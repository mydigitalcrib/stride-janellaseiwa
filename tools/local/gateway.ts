// A small stand-in for Supabase's web address, for this computer only: sign-in, the data API and private files, as far as this
// portal uses them. The database rules behind it are the real ones; this file only carries requests to them.
import type { PGlite } from '@electric-sql/pglite';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { asRole, type Claims } from './db.ts';

export const LOCAL_PUBLISHABLE_KEY = 'sb_publishable_local';
export interface Options { filesDir: string; secretKey: string; jwtSecret?: string }

const b64 = (value: string | Buffer) => Buffer.from(value).toString('base64url');
const HOUR = 3600;
class Refused extends Error {
  status: number;
  code: string;
  constructor(status: number, message: string, code = '') {
    super(message);
    this.status = status;
    this.code = code;
  }
}
const ident = (name: string) => {
  if (!/^[a-z_][a-z0-9_]*$/.test(name)) throw new Refused(400, `"${name}" isn't a valid name`, 'PGRST100');
  return `"${name}"`;
};
const hashPassword = (password: string, salt = crypto.randomBytes(16).toString('hex')) => `${salt}:${crypto.scryptSync(password, salt, 32).toString('hex')}`;
const samePassword = (password: string, stored: string | null) => {
  if (!stored) return false;
  const [salt] = stored.split(':');
  return crypto.timingSafeEqual(Buffer.from(hashPassword(password, salt)), Buffer.from(stored));
};

export function gateway(db: PGlite, options: Options) {
  const secret = options.jwtSecret ?? crypto.randomBytes(32).toString('hex');
  const mac = (text: string) => crypto.createHmac('sha256', secret).update(text).digest('base64url');
  const sign = (claims: object) => {
    const head = `${b64(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))}.${b64(JSON.stringify(claims))}`;
    return `${head}.${mac(head)}`;
  };
  const verify = (token: string): any => {
    const [head, body, mark] = token.split('.');
    if (!mark || JSON.parse(Buffer.from(head, 'base64url').toString()).alg !== 'HS256') return null;
    const expected = mac(`${head}.${body}`);
    if (mark.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(mark), Buffer.from(expected))) return null;
    const claims = JSON.parse(Buffer.from(body, 'base64url').toString());
    return claims.exp > Date.now() / 1000 ? claims : null;
  };

  /** Who is asking. A token that doesn't check out is refused, never treated as a visitor. */
  function whoIs(req: http.IncomingMessage): Claims {
    const key = String(req.headers.apikey || '');
    const bearer = String(req.headers.authorization || '').replace(/^Bearer /i, '');
    if (key !== LOCAL_PUBLISHABLE_KEY && key !== options.secretKey) throw new Refused(401, 'Invalid API key');
    if (key === options.secretKey && /Mozilla/.test(String(req.headers['user-agent']))) throw new Refused(401, 'Forbidden use of secret API key in browser'); // as Supabase does
    if (key === options.secretKey && (!bearer || bearer === key)) return { role: 'service_role' };
    if (!bearer || bearer === LOCAL_PUBLISHABLE_KEY) return { role: 'anon' };
    let claims = null;
    try {
      claims = verify(bearer);
    } catch {
      /* not a token */
    }
    if (!claims) throw new Refused(401, 'JWT expired or invalid', 'PGRST301');
    return { sub: claims.sub, role: 'authenticated' };
  }
  const onlyManager = (who: Claims) => {
    if (who.role !== 'service_role') throw new Refused(403, 'User not allowed', 'not_admin');
  };

  // ---- sign-in ----

  const shape = (u: any) => ({ id: u.id, aud: 'authenticated', role: 'authenticated', email: u.email, user_metadata: u.raw_user_meta_data, app_metadata: { provider: 'email' }, created_at: u.created_at });
  const one = async (sql: string, values: unknown[]) => (await db.query<any>(sql, values)).rows[0];
  async function session(user: any) {
    const now = Math.floor(Date.now() / 1000);
    const refresh = crypto.randomBytes(24).toString('hex');
    await db.query('insert into auth.refresh_tokens (token, user_id) values ($1, $2)', [refresh, user.id]);
    return { access_token: sign({ sub: user.id, role: 'authenticated', aud: 'authenticated', email: user.email, iat: now, exp: now + HOUR }), token_type: 'bearer', expires_in: HOUR, expires_at: now + HOUR, refresh_token: refresh, user: shape(user) };
  }
  const banned = (u: any) => u.banned_until && new Date(u.banned_until) > new Date();

  async function auth(route: string, query: URLSearchParams, body: any, who: Claims) {
    if (route === 'POST token') {
      if (query.get('grant_type') === 'password') {
        const user = await one('select * from auth.users where email = lower($1)', [String(body.email || '')]);
        if (!user || !samePassword(String(body.password || ''), user.encrypted_password)) throw new Refused(400, 'Invalid login credentials', 'invalid_credentials');
        if (banned(user)) throw new Refused(400, 'User is banned', 'user_banned');
        return session(user);
      }
      const row = await one('update auth.refresh_tokens set used = true where token = $1 and not used returning user_id', [String(body.refresh_token || '')]);
      const user = row && (await one('select * from auth.users where id = $1', [row.user_id]));
      if (!user || banned(user)) throw new Refused(400, 'Invalid Refresh Token', 'refresh_token_not_found');
      return session(user);
    }
    if (route === 'POST verify') {
      const kind = body.type === 'invite' ? 'invite' : 'recovery';
      const row = await one('delete from auth.one_time_tokens where token_hash = $1 and kind = $2 and expires_at > now() returning user_id', [String(body.token_hash || ''), kind]);
      if (!row) throw new Refused(403, 'Email link is invalid or has expired', 'otp_expired');
      return session(await one('select * from auth.users where id = $1', [row.user_id]));
    }
    if (route === 'POST signup') throw new Refused(422, 'Signups not allowed for this instance', 'signup_disabled');
    if (route === 'POST logout') {
      if (who.sub) await db.query('delete from auth.refresh_tokens where user_id = $1', [who.sub]);
      return null;
    }
    if (route === 'GET user' || route === 'PUT user') {
      if (!who.sub) throw new Refused(401, 'This endpoint requires a valid Bearer token', 'no_authorization');
      if (route === 'PUT user' && body.password) {
        if (String(body.password).length < 10) throw new Refused(422, 'Password should be at least 10 characters.', 'weak_password');
        await db.query('update auth.users set encrypted_password = $1 where id = $2', [hashPassword(body.password), who.sub]);
      }
      return shape(await one('select * from auth.users where id = $1', [who.sub]));
    }
    if (route.includes(' admin/')) {
      onlyManager(who);
      if (route === 'POST admin/generate_link') {
        let user = await one('select * from auth.users where email = lower($1)', [body.email]);
        if (body.type === 'invite' && user) throw new Refused(422, 'A user with this email address has already been registered', 'email_exists');
        if (body.type !== 'invite' && !user) throw new Refused(404, 'User not found', 'user_not_found');
        user ??= await one('insert into auth.users (email, raw_user_meta_data) values (lower($1), $2) returning *', [body.email, body.data ?? {}]);
        const token = crypto.randomBytes(28).toString('hex');
        await db.query(`insert into auth.one_time_tokens values ($1, $2, $3, now() + interval '1 day')`, [token, user.id, body.type]);
        return { ...shape(user), action_link: `http://localhost/verify?token=${token}`, email_otp: '', hashed_token: token, verification_type: body.type, redirect_to: '' };
      }
      const id = route.match(/^(PUT|DELETE) admin\/users\/([0-9a-f-]{36})$/);
      if (id?.[1] === 'DELETE') {
        await db.query('delete from auth.users where id = $1', [id[2]]);
        return {};
      }
      if (id?.[1] === 'PUT') {
        if (body.password) await db.query('update auth.users set encrypted_password = $1 where id = $2', [hashPassword(body.password), id[2]]);
        if (body.ban_duration) await db.query(`update auth.users set banned_until = ${body.ban_duration === 'none' ? 'null' : `now() + interval '100 years'`} where id = $1`, [id[2]]);
        return shape(await one('select * from auth.users where id = $1', [id[2]]));
      }
    }
    throw new Refused(404, 'Not found');
  }

  // ---- data ----

  const OPS: Record<string, string> = { eq: '=', neq: '<>', gt: '>', gte: '>=', lt: '<', lte: '<=' };
  function where(query: URLSearchParams, values: unknown[]) {
    const parts: string[] = [];
    for (const [key, raw] of query) {
      if (['select', 'order', 'limit', 'offset', 'on_conflict', 'columns'].includes(key)) continue;
      const [, op, value] = raw.match(/^([a-z]+)\.([\s\S]*)$/) || [];
      if (op === 'is' && /^(null|true|false)$/.test(value)) parts.push(`${ident(key)} is ${value}`);
      else if (op === 'in') {
        const list = value.slice(1, -1).match(/"(?:[^"\\]|\\.)*"|[^,]+/g) || [];
        values.push(list.map((v) => (v.startsWith('"') ? JSON.parse(v) : v)));
        parts.push(`${ident(key)}::text = any($${values.length}::text[])`);
      } else if (OPS[op]) parts.push(`${ident(key)} ${OPS[op]} $${values.push(value)}`);
      else throw new Refused(400, `The filter ${key}=${raw} isn't supported here`, 'PGRST100');
    }
    return parts.length ? ` where ${parts.join(' and ')}` : '';
  }
  const columns = (query: URLSearchParams) => (query.get('select') || '*').split(',').map((c) => (c.trim() === '*' ? '*' : ident(c.trim()))).join(', ');

  async function data(method: string, name: string, query: URLSearchParams, body: any, who: Claims, headers: http.IncomingHttpHeaders) {
    return asRole(db, who, async (tx) => {
      if (name.startsWith('rpc/')) {
        const fn = name.slice(4);
        ident(fn);
        const found = await tx.query<{ names: string[] | null; types: string[] }>(
          `select p.proargnames as names, array(select format_type(t, null) from unnest(p.proargtypes::oid[]) with ordinality u(t, n) order by n) as types from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = $1`, [fn]);
        const given = Object.entries(body || {}).filter(([, v]) => v !== undefined);
        const match = found.rows.find((f) => given.every(([k]) => f.names?.includes(k)));
        if (!match) throw new Refused(404, `Could not find the function public.${fn}`, 'PGRST202');
        const args = given.map(([k], i) => `${ident(k)} => $${i + 1}::${match.types[match.names!.indexOf(k)]}`);
        const { rows } = await tx.query<any>(`select to_json(public.${ident(fn)}(${args.join(', ')})) as r`, given.map(([, v]) => v));
        return rows[0].r;
      }
      const table = `public.${ident(name)}`;
      const values: unknown[] = [];
      let inner: string;
      if (method === 'GET') {
        const order = (query.get('order') || '').split(',').filter(Boolean).map((o) => {
          const [column, dir] = o.split('.');
          return `${ident(column)} ${dir === 'desc' ? 'desc' : 'asc'}${o.includes('nullslast') ? ' nulls last' : o.includes('nullsfirst') ? ' nulls first' : ''}`;
        });
        inner = `select ${columns(query)} from ${table}${where(query, values)}${order.length ? ` order by ${order.join(', ')}` : ''}${query.get('limit') ? ` limit ${Number(query.get('limit'))}` : ''}${query.get('offset') ? ` offset ${Number(query.get('offset'))}` : ''}`;
        const { rows } = await tx.query<any>(`select coalesce(json_agg(t), '[]') as r from (${inner}) t`, values);
        if (!String(headers.accept).includes('pgrst.object')) return rows[0].r;
        if (rows[0].r.length !== 1) throw new Refused(406, 'JSON object requested, multiple (or no) rows returned', 'PGRST116');
        return rows[0].r[0];
      }
      // Creators have no permission for any of these; they're here so the tests can prove it.
      const list = Array.isArray(body) ? body : [body];
      const keys = Object.keys(list[0] || {});
      const bind = (v: unknown) => `$${values.push(v !== null && typeof v === 'object' ? JSON.stringify(v) : v === null ? null : String(v))}`;
      if (method === 'POST') inner = `insert into ${table} (${keys.map(ident).join(', ')}) values ${list.map((r) => `(${keys.map((k) => bind(r[k])).join(', ')})`).join(', ')}`;
      else if (method === 'PATCH') inner = `update ${table} set ${keys.map((k) => `${ident(k)} = ${bind(list[0][k])}`).join(', ')}${where(query, values)}`;
      else if (method === 'DELETE') inner = `delete from ${table}${where(query, values)}`;
      else throw new Refused(405, 'Method not allowed');
      if (!String(headers.prefer).includes('return=representation')) return void (await tx.query(inner, values));
      const { rows } = await tx.query<any>(`${inner} returning ${columns(query)}`, values);
      return rows;
    });
  }

  // ---- private files ----

  const onDisk = (name: string) => {
    const file = path.resolve(options.filesDir, name);
    if (!file.startsWith(path.resolve(options.filesDir) + path.sep)) throw new Refused(400, 'Invalid key');
    return file;
  };
  const canRead = async (who: Claims, name: string) => (await asRole(db, who, (tx) => tx.query(`select 1 from storage.objects where bucket_id = 'portal' and name = $1`, [name]))).rows.length > 0;
  const send = (res: http.ServerResponse, name: string, extra: Record<string, string> = {}) => {
    res.writeHead(200, { 'content-type': name.endsWith('.pdf') ? 'application/pdf' : name.endsWith('.webp') ? 'image/webp' : 'application/octet-stream', 'cache-control': 'private, no-store', ...extra });
    fs.createReadStream(onDisk(name)).pipe(res);
  };

  async function files(req: http.IncomingMessage, res: http.ServerResponse, route: string, query: URLSearchParams, raw: Buffer) {
    const signed = route.match(/^object\/sign\/portal\/(.+)$/);
    if (signed && req.method === 'GET') {
      let ok = null;
      try {
        ok = verify(query.get('token') || '');
      } catch {
        /* not a token */
      }
      if (!ok || ok.file !== signed[1]) throw new Refused(400, 'InvalidJWT');
      const as = query.get('download');
      return send(res, signed[1], as === null ? {} : { 'content-disposition': `attachment; filename="${(as || path.basename(signed[1])).replace(/["\r\n]/g, '')}"` });
    }
    const who = whoIs(req);
    if (signed && req.method === 'POST') {
      if (!(await canRead(who, signed[1]))) throw new Refused(400, 'Object not found', '404');
      const token = sign({ file: signed[1], exp: Math.floor(Date.now() / 1000) + Math.min(Number(JSON.parse(raw.toString() || '{}').expiresIn) || 60, HOUR) });
      return json(res, 200, { signedURL: `/object/sign/portal/${signed[1]}?token=${token}` });
    }
    if (route === 'object/list/portal') return json(res, 200, (await asRole(db, who, (tx) => tx.query(`select name from storage.objects where bucket_id = 'portal' and name like $1`, [`${JSON.parse(raw.toString()).prefix || ''}%`]))).rows);
    if (route === 'object/portal' && req.method === 'DELETE') {
      onlyManager(who);
      for (const name of JSON.parse(raw.toString()).prefixes) {
        await db.query(`delete from storage.objects where bucket_id = 'portal' and name = $1`, [name]);
        fs.rmSync(onDisk(name), { force: true });
      }
      return json(res, 200, []);
    }
    const plain = route.match(/^object\/(?:authenticated\/|public\/)?portal\/(.+)$/);
    if (plain && req.method === 'GET') {
      if (route.includes('/public/') || !(await canRead(who, plain[1]))) throw new Refused(400, 'Object not found', '404');
      return send(res, plain[1]);
    }
    if (plain && (req.method === 'POST' || req.method === 'PUT')) {
      await asRole(db, who, (tx) => tx.query(`insert into storage.objects (bucket_id, name) values ('portal', $1) on conflict (bucket_id, name) do update set created_at = now()`, [plain[1]]));
      fs.mkdirSync(path.dirname(onDisk(plain[1])), { recursive: true });
      fs.writeFileSync(onDisk(plain[1]), raw);
      return json(res, 200, { Key: `portal/${plain[1]}` });
    }
    throw new Refused(404, 'Not found');
  }

  const json = (res: http.ServerResponse, status: number, body: unknown) => {
    res.writeHead(status, { 'content-type': 'application/json' });
    res.end(body === null || body === undefined ? (status === 200 ? 'null' : '') : JSON.stringify(body));
  };
  /** The same answers PostgREST gives for these database errors. */
  const statusOf = (error: any, who?: Claims) => (error.status ? error.status : error.code === '42501' ? (who?.role === 'anon' ? 401 : 403) : ['23505', '23503'].includes(error.code) ? 409 : 400);

  return http.createServer(async (req, res) => {
    res.setHeader('access-control-allow-origin', '*');
    res.setHeader('access-control-allow-headers', '*, authorization');
    res.setHeader('access-control-allow-methods', '*');
    if (req.method === 'OPTIONS') return void res.writeHead(204).end();
    const url = new URL(req.url || '/', 'http://localhost');
    let who: Claims | undefined;
    try {
      const chunks: Buffer[] = [];
      for await (const chunk of req) chunks.push(chunk);
      const raw = Buffer.concat(chunks);
      const at = decodeURIComponent(url.pathname);
      if (at.startsWith('/storage/v1/')) return await files(req, res, at.slice(12), url.searchParams, raw);
      const body = raw.length ? JSON.parse(raw.toString()) : null;
      who = whoIs(req);
      if (at.startsWith('/auth/v1/')) {
        const answer = await auth(`${req.method} ${at.slice(9)}`, url.searchParams, body ?? {}, who);
        return json(res, answer === null ? 204 : 200, answer);
      }
      if (at.startsWith('/rest/v1/')) {
        const answer = await data(req.method!, at.slice(9), url.searchParams, body, who, req.headers);
        return json(res, answer === undefined ? 204 : 200, answer);
      }
      throw new Refused(404, 'Not found');
    } catch (error: any) {
      json(res, statusOf(error, who), { code: error.code || '', message: error.message, error_code: error.code || undefined, msg: error.message, details: null, hint: null });
    }
  });
}
export { hashPassword };
