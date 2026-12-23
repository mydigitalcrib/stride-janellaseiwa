// Two invented creators, for the tests: one alone in English, and a couple in Spanish. They are the same in every creator's repository.
import { english } from './english.ts';
import { spanish } from './spanish.ts';

export const noravale = english({
  slug: 'noravale', display_name: 'Nora Vale', greeting_name: 'Nora', handle: '@noravale', timezone: 'Europe/London', theme: { base: 'editorial' },
  profile: { line: 'An invented creator who makes things by hand.', platforms: [{ name: 'Instagram', url: 'https://example.com/noravale' }], website: 'https://example.com/noravale' },
  people: [{ email: 'nora@demo.test', name: 'Nora', language: 'en' }],
  documents: [{ title: 'Nora’s portfolio', kind: 'website', url: 'https://example.com/noravale', note: 'The link I send to brands.' }, { title: 'Instagram', kind: 'social', url: 'https://example.com/noravale/instagram' }],
});
export const solyteo = spanish({
  slug: 'solyteo', display_name: 'Sol & Teo', greeting_name: 'Sol & Teo', handle: '@solyteo', timezone: 'America/Vancouver', theme: { base: 'playful' },
  profile: { line: 'Una pareja inventada, con dos cocinas.', platforms: [{ name: 'Instagram', url: 'https://example.com/solyteo' }], website: 'https://example.com/solyteo' },
  people: [{ email: 'sol@demo.test', name: 'Sol', language: 'es' }, { email: 'teo@demo.test', name: 'Teo', language: 'en' }],
  documents: [{ title: 'Su página para marcas', kind: 'website', url: 'https://example.com/solyteo', note: 'El enlace que mando a las marcas.' }],
});
export const SAMPLES = [noravale, solyteo];
