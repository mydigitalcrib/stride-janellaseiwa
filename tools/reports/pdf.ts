// A plain, readable PDF of a report file, for when the research has no PDF of its own.
import { PDFDocument, StandardFonts, rgb, type PDFFont } from 'pdf-lib';

const A4: [number, number] = [595, 842];
const M = 56;
/** The standard PDF letters don't include every symbol. */
const safe = (text: string) => text.replace(/[^\x20-\x7E\u00A0-\u00FF\u2013\u2014\u2018\u2019\u201C\u201D\u2026\u20AC\u2022]/g, '');

export async function reportPdf(report: any): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(report.title);
  const serif = await doc.embedFont(StandardFonts.TimesRoman);
  const sans = await doc.embedFont(StandardFonts.Helvetica);
  let page = doc.addPage(A4);
  let y = A4[1] - M;
  const write = (text: string, font: PDFFont, size: number, gap: number, tone = 0.12) => {
    for (const paragraph of safe(text).split('\n')) {
      let line = '';
      const flush = () => {
        if (y < M + size) { page = doc.addPage(A4); y = A4[1] - M; }
        page.drawText(line, { x: M, y: y - size, size, font, color: rgb(tone, tone, tone) });
        y -= size * 1.4;
        line = '';
      };
      for (const word of paragraph.split(/\s+/)) {
        if (line && font.widthOfTextAtSize(`${line} ${word}`, size) > A4[0] - M * 2) flush();
        line = line ? `${line} ${word}` : word;
      }
      if (line) flush();
    }
    y -= gap;
  };
  const day = (d: string) => new Intl.DateTimeFormat(report.language === 'es' ? 'es' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${d}T12:00:00Z`));
  write(`${day(report.period.start)} – ${day(report.period.end)}`, sans, 10, 8, 0.4);
  write(report.title, serif, 30, 6);
  if (report.subtitle) write(report.subtitle, serif, 15, 6, 0.3);
  write(report.summary, sans, 11.5, 18);
  for (const item of report.items) {
    write(item.name, serif, 18, 2);
    write(item.description, sans, 11, 4);
    if (item.hook) write(`“${item.hook}”`, serif, 13, 4, 0.3);
    for (const step of item.execution || []) write(`• ${step}`, sans, 10.5, 0);
    for (const s of item.sources || []) write(`${s.label}: ${s.url}`, sans, 9, 0, 0.45);
    y -= 14;
  }
  for (const s of report.sections || []) { write(s.title, serif, 18, 2); write([...s.paragraphs, ...(s.steps || []).map((x: string) => `• ${x}`)].join('\n'), sans, 11, 12); }
  for (const l of report.limits || []) write(l, sans, 9.5, 2, 0.4);
  return doc.save();
}
