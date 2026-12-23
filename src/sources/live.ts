// The real source. It can only read what the database lets this person read (supabase/migrations/…_security.sql), and it changes
// things by calling the functions in …_creator_actions.sql. There's nothing secret in here.
import { createClient } from '@supabase/supabase-js';
import type { Portal, Source } from '../lib/types.ts';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
/** Without an address the page says so instead of failing later. */
export const configured = Boolean(url && key);
export const supabase = createClient(url || 'http://localhost', key || 'missing', { auth: { detectSessionInUrl: false, storageKey: 'behind-your-brand' } });

export type Access = 'active' | 'paused' | 'none';
const check = <T>({ data, error }: { data: T; error: { message: string } | null }): T => {
  if (error) throw new Error(error.message);
  return data;
};
export const myAccess = async () => check(await supabase.rpc('my_access')) as Access;

/** Each link opens one creator's portal. An account of another one finds nothing here, even though the database would let it read its own. */
export class NotThisSite extends Error {}
export function liveSource(): Source {
  let creator = '';
  const rpc = async (name: string, args: object) => void check(await supabase.rpc(name, args));
  return {
    mode: 'live',
    async load() {
      const creators = check(await supabase.from('creators').select('id,slug,display_name,greeting_name,handle,language,timezone,theme,profile,manager_note,manager_note_on,last_synced_at').order('display_name')) as any[];
      const mine = __SITE__.slug ? creators.find((c) => c.slug === __SITE__.slug) : creators[0];
      if (!mine) throw new NotThisSite();
      creator = mine.id;
      const from = (table: string, columns = '*') => supabase.from(table).select(columns).eq('creator_id', creator);
      const [members, brands, events, opportunities, responses, reports, items, feedback, marks, goals, months, meetings, actions, documents, comments, notices] = (
        await Promise.all([
          from('memberships', 'display_name,language,appearance,notifications_seen_at'),
          from('brand_updates'),
          from('brand_events', 'brand_id,happened_on,kind,note').order('happened_on'),
          from('opportunities').order('created_at', { ascending: false }),
          from('opportunity_responses').order('created_at'),
          from('reports', 'id,type,period_start,period_end,series,version,language,title,subtitle,summary,research_from,research_to,change_note,pdf_path,status,published_at').order('period_end', { ascending: false }),
          from('report_items', 'series,key,position,kind,nature,name,description,platforms,category,pillar,maturity,confidence').order('position'),
          from('idea_feedback', 'series,item_key,item_name,state,content_url,updated_at'),
          from('report_marks', 'series,read_version,bookmarked'),
          from('goals').order('position'),
          from('goal_months', 'month,manager_reflection,creator_reflection'),
          from('meetings').order('starts_at'),
          from('action_items').order('position'),
          from('documents').order('position'),
          from('comments', 'id,subject,subject_id,body,author,author_name,created_at').order('created_at'),
          from('notifications', 'id,kind,title,link,created_at').order('created_at', { ascending: false }).limit(20),
        ])
      ).map((r) => check(r as any) as any[]);
      const me = members[0];
      return {
        me: { name: me.display_name, language: me.language, appearance: me.appearance, seenAt: me.notifications_seen_at },
        creator: mine,
        brands: brands.map((b) => ({ ...b, events: events.filter((e) => e.brand_id === b.id) })),
        opportunities: opportunities.map((o) => ({ ...o, responses: responses.filter((r) => r.opportunity_id === o.id) })),
        reports, items, feedback, marks, goals, months, meetings, actions, documents, comments, notices,
      } as Portal;
    },
    async content(series, version) {
      const query = supabase.from('reports').select('content').eq('creator_id', creator).eq('series', series);
      const rows = check(await (version ? query.eq('version', version) : query.eq('status', 'published'))) as any[];
      if (!rows.length) throw new Error('That report isn’t here.');
      return rows[0].content;
    },
    async file(path, download) {
      const { data } = await supabase.storage.from('portal').createSignedUrl(path, 300, download ? { download } : undefined);
      return data?.signedUrl ?? null;
    },
    setPreferences: (p) => rpc('set_my_preferences', { p_creator: creator, p_language: p.language ?? null, p_appearance: p.appearance ?? null }),
    seeNotices: () => rpc('see_notifications', { p_creator: creator }),
    mark: (series, p) => rpc('mark_report', { p_creator: creator, p_series: series, p_read: p.read ?? null, p_bookmarked: p.bookmarked ?? null }),
    setIdea: (series, item, state, link) => rpc('set_idea_state', { p_creator: creator, p_series: series, p_key: item, p_state: state, p_url: link ?? null }),
    comment: (subject, id, body) => rpc('add_comment', { p_creator: creator, p_subject: subject, p_subject_id: id, p_body: body }),
    respond: (id, answer, p) => rpc('respond_to_opportunity', { p_creator: creator, p_opportunity: id, p_answer: answer, p_amount: p.amount ?? null, p_currency: p.currency ?? null, p_comment: p.comment ?? null }),
    updateGoal: (id, p) => rpc('update_my_goal', { p_goal: id, p_progress: p.progress ?? null, p_done: p.done ?? null }),
    reflect: (month, text) => rpc('save_reflection', { p_creator: creator, p_month: month, p_text: text }),
    tick: (id, done) => rpc('tick_action', { p_action: id, p_done: done }),
    async signOut() {
      await supabase.auth.signOut();
    },
  };
}
