/// <reference types="vite/client" />
declare const __KIND__: 'live' | 'preview' | 'demo';
/** Whose site this is (site/site.ts). */
declare const __SITE__: { slug: string; theme: { base: string } };
interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string;
  /** Only when running on this computer with the invented accounts. */
  readonly VITE_LOCAL_ACCOUNTS?: string;
}
