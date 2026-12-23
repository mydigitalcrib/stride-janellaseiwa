// The sample portal for this site. Only the public name, handle, line, links and photos are real: every brand, figure and date is invented.
import { english } from '../tools/demo/english.ts';
import { SITE } from './site.ts';

export const demo = english({
  slug: SITE.slug, theme: SITE.theme, display_name: 'Janella Ihebuzor', greeting_name: 'Janella', handle: '@janellaseiwa', timezone: 'Europe/London',
  profile: {
    line: 'Honest, warm stories about family, faith and making things by hand.', platforms: [{ name: 'Instagram', url: 'https://www.instagram.com/janellaseiwa/' }],
    website: 'https://mydigitalcrib.github.io/janellaseiwa/', photo: '/creators/janella.webp', cover: '/creators/janella-camera.webp',
  },
  people: [{ email: 'janella@demo.test', name: 'Janella', language: 'en' }],
  documents: [
    { title: 'The Janella Diaries', kind: 'website', url: 'https://mydigitalcrib.github.io/janellaseiwa/', note: 'The link I send to brands.' },
    { title: 'Instagram', kind: 'social', url: 'https://www.instagram.com/janellaseiwa/' },
  ],
});
