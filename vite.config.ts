import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { SITE } from './site/site.ts';

// Three builds of the same portal:
//   (normal)        the real one: signs in and reads from Supabase.
//   --mode preview  for Stride OS: shows what a creator will see before it's published. No sign-in, no network.
//   --mode demo     the invented sample creators, without any database. For showing the design to somebody.
export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss()],
  base: mode === 'preview' || mode === 'demo' ? './' : '/',
  // BYB_ANY_CREATOR: only for the tests, which use invented creators.
  define: { __SITE__: JSON.stringify(process.env.BYB_ANY_CREATOR ? { slug: '', theme: { base: 'house' } } : SITE), __KIND__: JSON.stringify(mode === 'preview' ? 'preview' : mode === 'demo' ? 'demo' : 'live') },
  build: { target: 'es2022', sourcemap: false, chunkSizeWarningLimit: 700 },
  server: { host: '127.0.0.1' },
}));
