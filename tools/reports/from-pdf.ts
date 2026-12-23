// Takes the text out of a report PDF, so it can be read and searched in the portal. The trends aren't guessed: they're added later, by
// Claude, ChatGPT or Codex reading the PDF, or the report is published as text and PDF only.
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

interface Line { text: string; size: number; gap: number }

export async function readPdf(data: Uint8Array): Promise<{ pages: number; sections: { title: string; paragraphs: string[] }[] }> {
  const task = getDocument({ data, verbosity: 0 });
  const doc = await task.promise;
  const lines: Line[] = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const { items } = await (await doc.getPage(n)).getTextContent();
    let y: number | null = null;
    for (const item of items as any[]) {
      if (typeof item.str !== 'string') continue;
      const [size, at] = [Math.hypot(item.transform[2], item.transform[3]), item.transform[5]];
      if (y !== null && Math.abs(at - y) < size * 0.5) lines.at(-1)!.text += item.str;
      else if (item.str.trim()) {
        lines.push({ text: item.str, size, gap: y === null ? 99 : (y - at) / size });
        y = at;
      }
    }
  }
  const pages = doc.numPages;
  await task.destroy();
  if (!lines.length) throw new Error('This PDF has no text in it (it may be a scan). It can still be published as a PDF with its title and dates.');
  // The size most letters have is the body; clearly bigger is a heading.
  const letters = new Map<number, number>();
  for (const l of lines) letters.set(Math.round(l.size * 2) / 2, (letters.get(Math.round(l.size * 2) / 2) || 0) + l.text.length);
  const body = [...letters].sort((a, b) => b[1] - a[1])[0][0];
  const sections: { title: string; paragraphs: string[] }[] = [];
  let heading = false;
  for (const l of lines) {
    const text = l.text.replace(/\s+/g, ' ').trim();
    if (!text || /^\d{1,3}$/.test(text)) continue; // page numbers
    if (l.size > body * 1.2) {
      if (heading && l.gap < 2) sections.at(-1)!.title += ` ${text}`;
      else sections.push({ title: text, paragraphs: [] });
      heading = true;
      continue;
    }
    if (!sections.length) sections.push({ title: '', paragraphs: [] });
    const { paragraphs } = sections.at(-1)!;
    if (!paragraphs.length || l.gap > 1.8 || /^[•\-–]\s/.test(text)) paragraphs.push(text);
    else paragraphs[paragraphs.length - 1] += ` ${text}`;
    heading = false;
  }
  return { pages, sections };
}

export async function reportFromPdf(data: Uint8Array, about: { creator: string; type: string; start: string; end: string; title?: string; language?: string; summary?: string }) {
  const { pages, sections } = await readPdf(data);
  const title = about.title || sections.find((s) => s.title)?.title || 'Trend report';
  const first = sections.flatMap((s) => s.paragraphs).find((p) => p.length > 60) || '';
  return {
    pages,
    report: {
      schema: 'byb.trend-report/1', creator: about.creator, type: about.type, language: about.language || 'en', title: title.slice(0, 120), summary: (about.summary || first).slice(0, 900),
      period: { start: about.start, end: about.end }, version: 1, createdBy: 'pdf-import', figuresChecked: false, items: [],
      sections: sections.filter((s) => s.paragraphs.length).slice(0, 20).map((s) => ({ title: s.title || title, paragraphs: s.paragraphs })),
      limits: [],
    },
  };
}
