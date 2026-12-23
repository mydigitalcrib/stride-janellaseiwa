/** Who the sample is about. Everything else in a sample is invented. */
export interface Who {
  slug: string; display_name: string; greeting_name: string; handle: string; timezone: string;
  theme: { base: string }; profile: { line: string; platforms: { name: string; url: string }[]; website?: string; photo?: string; cover?: string };
  people: { email: string; name: string; language: string }[];
  documents: { title: string; kind: string; url: string; note?: string }[];
}
/** Numbers of their own for each creator, so two samples can share a database. */
export const idsFor = (slug: string) => {
  let h = 7;
  for (const c of slug) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return (n: number) => `${h.toString(16).padStart(8, '0')}-0000-4000-8000-${String(n).padStart(12, '0')}`;
};
