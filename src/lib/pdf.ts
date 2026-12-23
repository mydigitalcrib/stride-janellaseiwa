// Draws a PDF with Mozilla's pdf.js, one page at a time as they come into view. Loaded only when somebody opens a PDF.
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';
import worker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

GlobalWorkerOptions.workerSrc = worker;

export async function openPdf(address: string, box: HTMLElement, ready: (pages: number) => void, name: (page: number, of: number) => string) {
  const task = getDocument({ url: address, isEvalSupported: false } as Parameters<typeof getDocument>[0]);
  const doc = await task.promise;
  const first = await doc.getPage(1);
  const shape = first.getViewport({ scale: 1 });
  const draw = async (canvas: HTMLCanvasElement, number: number) => {
    const page = await doc.getPage(number);
    const width = canvas.clientWidth || 800;
    const viewport = page.getViewport({ scale: (width / page.getViewport({ scale: 1 }).width) * Math.min(window.devicePixelRatio || 1, 2) });
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    canvas.style.aspectRatio = `${viewport.width} / ${viewport.height}`;
    await page.render({ canvas, viewport }).promise;
    // The words, for screen readers: a drawing says nothing.
    const text = await page.getTextContent();
    canvas.textContent = text.items.map((t) => ('str' in t ? t.str : '')).join(' ');
    canvas.dataset.drawn = 'yes';
  };
  const watcher = new IntersectionObserver((seen) => {
    for (const s of seen) if (s.isIntersecting) {
      watcher.unobserve(s.target);
      draw(s.target as HTMLCanvasElement, Number((s.target as HTMLElement).dataset.page)).catch(() => {});
    }
  }, { rootMargin: '600px' });
  box.replaceChildren(...Array.from({ length: doc.numPages }, (_, i) => {
    const canvas = document.createElement('canvas');
    canvas.dataset.page = String(i + 1);
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', name(i + 1, doc.numPages));
    canvas.style.aspectRatio = `${shape.width} / ${shape.height}`;
    return canvas;
  }));
  ready(doc.numPages);
  box.querySelectorAll('canvas').forEach((c) => watcher.observe(c));
  return () => {
    watcher.disconnect();
    task.destroy();
  };
}
