export type Language = 'en' | 'es';
export type Appearance = 'system' | 'light' | 'dark';
export type Owner = 'manager' | 'creator';
export type BrandStatus = 'researching' | 'preparing' | 'pitched' | 'follow_up_sent' | 'awaiting_response' | 'interested' | 'negotiating' | 'awaiting_approval' | 'confirmed' | 'in_progress' | 'completed' | 'declined' | 'on_hold';
export type EventKind = 'pitched' | 'follow_up' | 'replied' | 'inbound' | 'interested' | 'negotiating' | 'awaiting_approval' | 'confirmed' | 'in_progress' | 'completed' | 'declined' | 'note';
export type IdeaState = 'interested' | 'saved' | 'planning' | 'filmed' | 'published' | 'not_for_me';
export type Answer = 'interested' | 'not_interested' | 'more_info' | 'different_rate';
export type Subject = 'idea' | 'opportunity' | 'goal' | 'meeting' | 'brand';

export interface Theme { base?: 'editorial' | 'playful' | 'house'; accent?: string; paper?: string; ink?: string }
export interface Creator {
  id: string; slug: string; display_name: string; greeting_name: string; handle: string | null; language: Language; timezone: string; theme: Theme;
  profile: { line?: string; pillars?: string[]; platforms?: { name: string; url: string }[]; website?: string; photo?: string; cover?: string };
  manager_note: string | null; manager_note_on: string | null; last_synced_at: string | null;
}
export interface BrandEvent { happened_on: string; kind: EventKind; note: string | null }
export interface Brand {
  id: string; brand_name: string; name_hidden: boolean; logo: string | null; category: string | null; source: string; status: BrandStatus; first_contact_on: string | null;
  latest_activity_on: string | null; next_step: string | null; deliverables: string | null; budget_amount: number | null; budget_currency: string | null; timeline: string | null; public_note: string | null; events: BrandEvent[];
}
export interface Response { id: string; opportunity_id: string; author_name: string; answer: Answer; suggested_amount: number | null; suggested_currency: string | null; comment: string | null; created_at: string }
export interface Opportunity {
  id: string; brand_name: string; title: string | null; overview: string; compensation_amount: number | null; compensation_currency: string | null; compensation_note: string | null; deliverables: string | null;
  usage_rights: string | null; exclusivity: string | null; campaign_dates: string | null; decide_by: string | null; brief: string | null; brief_path: string | null; recommendation: string | null; status: 'open' | 'closed'; outcome: string | null;
  responses: Response[];
}
export type ReportType = 'weekly' | 'monthly' | 'quarterly' | 'annual' | 'seasonal';
export interface Report {
  id: string; type: ReportType; period_start: string; period_end: string; series: string; version: number; language: Language; title: string; subtitle: string | null; summary: string; research_from: string | null; research_to: string | null;
  change_note: string | null; pdf_path: string | null; status: 'published' | 'superseded'; published_at: string;
}
export interface SourceLink { label: string; url: string; checkedOn?: string; evidence?: string }
export interface ItemDetail {
  key: string; kind: 'trend' | 'idea'; nature: 'observed' | 'prediction' | 'suggestion'; name: string; description: string; platforms?: string[]; category?: string; pillar?: string; whyItMatters?: string; whyItFits?: string; hook?: string;
  execution?: string[]; adaptation?: string; caption?: string; format?: string; effort?: string; caution?: string; commercial?: string; brandCategories?: string[]; maturity?: string; confidence?: string; window?: { from?: string; to?: string; note?: string }; sources?: SourceLink[];
}
export interface ReportContent {
  title: string; items: ItemDetail[]; highlights?: { title: string; body: string }[]; audience?: { text: string; source?: SourceLink }[]; sections?: { title: string; paragraphs: string[]; steps?: string[] }[]; limits?: string[]; sources?: SourceLink[];
}
/** One trend or idea, light, for search and filters. */
export interface Item { series: string; key: string; position: number; kind: 'trend' | 'idea'; nature: ItemDetail['nature']; name: string; description: string; platforms: string[]; category: string | null; pillar: string | null; maturity: string | null; confidence: string | null }
export interface Feedback { series: string; item_key: string; item_name: string; state: IdeaState; content_url: string | null; updated_at: string }
export interface Mark { series: string; read_version: number | null; bookmarked: boolean }
export interface Goal { id: string; month: string; owner: Owner; title: string; detail: string | null; metric: 'brands_contacted' | 'follow_ups' | 'opportunities' | 'negotiations' | null; target: number | null; progress: number; due_on: string | null; status: 'open' | 'done' | 'moved'; position: number }
export interface GoalMonth { month: string; manager_reflection: string | null; creator_reflection: string | null }
export interface Meeting { id: string; title: string | null; starts_at: string; minutes: number; status: 'proposed' | 'confirmed' | 'done' | 'cancelled'; agenda: string[]; notes: string | null; join_url: string | null }
export interface Action { id: string; meeting_id: string | null; owner: Owner; title: string; due_on: string | null; done_at: string | null; position: number }
export interface Doc { id: string; title: string; kind: string; note: string | null; url: string | null; storage_path: string | null; position: number }
export interface Comment { id: string; subject: Subject; subject_id: string; body: string; author: Owner; author_name: string; created_at: string }
export interface Notice { id: string; kind: 'report' | 'opportunity' | 'meeting' | 'reply'; title: string; link: string; created_at: string }

export interface Portal {
  me: { name: string; language: Language | null; appearance: Appearance; seenAt: string | null };
  creator: Creator; brands: Brand[]; opportunities: Opportunity[]; reports: Report[]; items: Item[]; feedback: Feedback[]; marks: Mark[]; goals: Goal[]; months: GoalMonth[]; meetings: Meeting[]; actions: Action[]; documents: Doc[]; comments: Comment[]; notices: Notice[];
}

/** Where the portal's data comes from: the database, or an approved snapshot in memory (the manager's preview and the public demo). */
export interface Source {
  mode: 'live' | 'demo' | 'preview';
  load(): Promise<Portal>;
  content(series: string, version?: number): Promise<ReportContent>;
  /** A link to a private file that stops working after a few minutes, or null. */
  file(path: string, download?: string): Promise<string | null>;
  setPreferences(p: { language?: Language; appearance?: Appearance }): Promise<void>;
  seeNotices(): Promise<void>;
  mark(series: string, p: { read?: boolean; bookmarked?: boolean }): Promise<void>;
  setIdea(series: string, key: string, state: IdeaState | null, url?: string): Promise<void>;
  comment(subject: Subject, id: string, body: string): Promise<void>;
  respond(id: string, answer: Answer, p: { amount?: number; currency?: string; comment?: string }): Promise<void>;
  updateGoal(id: string, p: { progress?: number; done?: boolean }): Promise<void>;
  reflect(month: string, text: string): Promise<void>;
  tick(id: string, done: boolean): Promise<void>;
  signOut?(): Promise<void>;
}
