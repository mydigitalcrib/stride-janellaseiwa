// What the portal and Stride OS agree on. The same file is in both repositories, byte for byte: change it here, copy it there
// (stride-talent-workspace/src/portals/contract/) and raise CONTRACT when the meaning changes. No libraries, so it runs in both.

export const CONTRACT = 1;
export const REPORT_FORMAT = 'byb.trend-report/1';
export const SNAPSHOT_FORMAT = 'byb.snapshot/1';

export const REPORT_TYPES = ['weekly', 'monthly', 'quarterly', 'annual', 'seasonal'];
export const BRAND_STATUSES = ['researching', 'preparing', 'pitched', 'follow_up_sent', 'awaiting_response', 'interested', 'negotiating', 'awaiting_approval', 'confirmed', 'in_progress', 'completed', 'declined', 'on_hold'];
/** The brand has answered and wants to talk. A pitch without an answer never belongs here. */
export const TALKING = ['interested', 'negotiating', 'awaiting_approval'];
export const IN_NEGOTIATION = ['negotiating', 'awaiting_approval'];
export const WON = ['confirmed', 'in_progress', 'completed'];
/** The only details of each record that may ever be published. The database refuses any other. */
export const PUBLIC_FIELDS = {
  creator: ['slug', 'display_name', 'greeting_name', 'handle', 'profile', 'theme', 'language', 'timezone', 'manager_note', 'manager_note_on'],
  brands: ['id', 'brand_name', 'name_hidden', 'logo', 'category', 'source', 'status', 'first_contact_on', 'latest_activity_on', 'next_step', 'deliverables', 'budget_amount', 'budget_currency', 'timeline', 'public_note', 'events'],
  opportunities: ['id', 'brand_name', 'title', 'overview', 'compensation_amount', 'compensation_currency', 'compensation_note', 'deliverables', 'usage_rights', 'exclusivity', 'campaign_dates', 'decide_by', 'brief', 'brief_path', 'recommendation', 'status', 'outcome'],
  goals: ['id', 'month', 'owner', 'title', 'detail', 'metric', 'target', 'progress', 'due_on', 'status', 'position'],
  months: ['month', 'manager_reflection'],
  meetings: ['id', 'title', 'starts_at', 'minutes', 'status', 'agenda', 'notes', 'join_url'],
  actions: ['id', 'meeting_id', 'owner', 'title', 'due_on', 'done_at', 'position'],
  documents: ['id', 'title', 'kind', 'note', 'url', 'storage_path', 'position'],
};

// ---- a small reader of JSON Schema: only the parts trend-report.schema.json uses ----

const typeOf = (v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : Number.isInteger(v) ? 'integer' : typeof v);
export const isDay = (text) => /^\d{4}-\d{2}-\d{2}$/.test(text || '') && !Number.isNaN(Date.parse(`${text}T00:00:00Z`)) && new Date(`${text}T00:00:00Z`).toISOString().slice(0, 10) === text;

/** Every way `value` breaks `schema`: [{ at, message }]. */
export function schemaErrors(value, schema, root = schema, at = '') {
  if (schema.$ref) return schemaErrors(value, root.$defs[schema.$ref.split('/').at(-1)], root, at);
  const wrong = (message) => [{ at: at || 'the file', message }];
  if ('const' in schema) return value === schema.const ? [] : wrong(`has to be "${schema.const}"`);
  if (schema.enum) return schema.enum.includes(value) ? [] : wrong(`has to be one of: ${schema.enum.join(', ')}`);
  const type = typeOf(value);
  if (schema.type && schema.type !== type && !(schema.type === 'number' && type === 'integer')) return wrong(`has to be ${{ object: 'a group of details', array: 'a list', string: 'text', integer: 'a whole number', boolean: 'true or false' }[schema.type]}`);
  if (type === 'string') {
    if (schema.minLength > value.trim().length) return wrong(value.trim() ? 'is too short' : 'is empty');
    if (schema.maxLength < value.length) return wrong(`is longer than ${schema.maxLength} letters`);
    if (schema.format === 'date' && !isDay(value)) return wrong('isn’t a real date (YYYY-MM-DD)');
    if (schema.pattern && !new RegExp(schema.pattern).test(value)) return wrong(schema.pattern.startsWith('^https') ? 'has to be a link that starts with https://' : 'isn’t written the right way');
  }
  if (type === 'integer' && schema.minimum > value) return wrong(`has to be ${schema.minimum} or more`);
  if (type === 'array') {
    if (schema.maxItems < value.length) return wrong(`has more than ${schema.maxItems}`);
    return schema.items ? value.flatMap((item, i) => schemaErrors(item, schema.items, root, `${at}[${i + 1}]`)) : [];
  }
  if (type === 'object') {
    const join = (key) => (at ? `${at}.${key}` : key);
    return [
      ...(schema.required || []).filter((key) => value[key] === undefined).map((key) => ({ at: join(key), message: 'is missing' })),
      ...Object.keys(value).flatMap((key) => (schema.properties?.[key] ? schemaErrors(value[key], schema.properties[key], root, join(key)) : schema.additionalProperties === false ? [{ at: join(key), message: 'isn’t part of the format' }] : [])),
    ];
  }
  return [];
}

const LONGEST = { weekly: 8, monthly: 32, quarterly: 100, annual: 370, seasonal: 200 };
const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000) + 1;

/** { errors, warnings }: [{ at, message }]. A report with errors can't be published; a warning is for Michelle to look at. */
export function checkReport(report, schema) {
  const errors = schemaErrors(report, schema);
  if (errors.length) return { errors, warnings: [] };
  const warnings = [];
  const bad = (at, message) => errors.push({ at, message });
  const look = (at, message) => warnings.push({ at, message });
  const { period, research, items } = report;
  if (period.end < period.start) bad('period', 'ends before it starts');
  else if (days(period.start, period.end) > LONGEST[report.type]) bad('period', `is too long for a ${report.type} report`);
  if (research && research.to < research.from) bad('research', 'ends before it starts');
  if (report.version > 1 && !report.changeNote) bad('changeNote', 'is needed: say what changed in this version');
  if (!items.length && !report.sections?.length) bad('items', 'is empty, and there is no text to read either');
  if (!report.figuresChecked) look('figuresChecked', 'is false: check the numbers before you approve it');
  const keys = new Set();
  items.forEach((item, i) => {
    const at = `items[${i + 1}] “${item.name}”`;
    if (keys.has(item.key)) bad(at, `has the same key as another one (${item.key})`);
    keys.add(item.key);
    if (item.kind === 'idea' && item.nature === 'observed' && !item.sources?.length) bad(at, 'says it was observed but has no source');
    if (item.kind === 'trend' && item.nature === 'suggestion') bad(at, 'is a trend, so it has to be observed or a prediction');
    if (item.kind === 'trend' && item.nature === 'observed' && !item.sources?.length) bad(at, 'was observed, so it needs at least one source');
    if (item.nature === 'prediction' && !item.confidence) bad(at, 'is a prediction, so it needs a confidence: low, medium or high');
    if (item.nature === 'observed' && item.confidence) look(at, 'was observed, so the confidence isn’t shown');
    if (item.window?.from && item.window?.to && item.window.to < item.window.from) bad(at, 'has a posting window that ends before it starts');
    for (const s of item.sources || []) if (!s.checkedOn) look(at, `doesn’t say when “${s.label}” was checked`);
  });
  // Text that shouldn't reach a creator.
  const text = JSON.stringify(report);
  if (/\[\[|\]\]|\{\{|\bTODO\b|\bTBC\b|[Ll]orem ipsum/.test(text)) /* capitals only: “todo” is a Spanish word */ bad('the text', 'still has blanks to fill in ([[ … ]], TODO)');
  const mail = text.match(/[\w.+-]+@[\w-]+\.[a-z]{2,}/i);
  if (mail) bad('the text', `has an email address (${mail[0]}). Take it out`);
  const inner = text.match(/\b(commission|minimum rate|our margin|manager['’]s? (only|notes?)|internal (note|only)|partnership radar|manager actions?|brand prospects?|outreach list|comisión|tarifa mínima)\b/i);
  if (inner) look('the text', `mentions “${inner[0]}”: is that for the creator?`);
  const promise = text.match(/\bguarantee[ds]?\b|\bgarantiza\w*/i);
  if (promise) look('the text', `says “${promise[0]}”. Results are never promised`);
  return { errors, warnings };
}

/** The same content always gives the same text, whatever order the details come in. */
export const canonical = (value) =>
  Array.isArray(value) ? `[${value.map(canonical).join(',')}]` : value && typeof value === 'object' ? `{${Object.keys(value).sort().filter((k) => value[k] !== undefined).map((k) => `${JSON.stringify(k)}:${canonical(value[k])}`).join(',')}}` : JSON.stringify(value);
export async function checksumOf(value) {
  const bytes = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(canonical(value)));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
export const seriesOf = (report) => `${report.type}:${report.period.start}`;
/** What makes a report the same report. Two files with the same one are a duplicate. */
export const identityOf = (report) => [report.creator, report.type, report.period.start, report.period.end, `v${report.version}`].join(' ');

/** Which details of a snapshot aren't allowed out: ["brands: notes"]. Empty when it's fine. */
export function leaksIn(snapshot) {
  const found = [];
  const look = (name, record) => Object.keys(record || {}).forEach((key) => !PUBLIC_FIELDS[name].includes(key) && found.push(`${name}: ${key}`));
  look('creator', snapshot.creator);
  for (const [name, list] of Object.entries(snapshot)) {
    if (['contract', 'creator'].includes(name)) continue;
    if (!PUBLIC_FIELDS[name]) found.push(name);
    else for (const record of list) look(name, record);
  }
  for (const b of snapshot.brands || []) for (const e of b.events || []) for (const key of Object.keys(e)) if (!['happened_on', 'kind', 'note'].includes(key)) found.push(`brand history: ${key}`);
  return [...new Set(found)];
}
