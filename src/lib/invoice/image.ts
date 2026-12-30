import "server-only";
import path from "node:path";
import { type Canvas, createCanvas } from "@napi-rs/canvas";

/*
 * Turns the invoice PDF into a sharp picture. Pages are drawn at 4x
 * (about 290 dots per inch) and stacked into one tall image, which is easy
 * to send on WhatsApp or by email.
 */

const SCALE = 4;
const GAP = 24;

/** Rows of blank paper kept under the last line of a trimmed picture (about 0.3 inch). */
const TRIM_MARGIN = 22 * SCALE;

/** The lowest row on the canvas that holds anything darker than near white. */
function lastInkRow(canvas: Canvas, width: number, height: number): number {
  const ctx = canvas.getContext("2d");
  const { data } = ctx.getImageData(0, 0, width, height);
  for (let y = height - 1; y >= 0; y -= 1) {
    const row = y * width * 4;
    for (let x = 0; x < width; x += 2) {
      const o = row + x * 4;
      if (data[o] < 235 || data[o + 1] < 235 || data[o + 2] < 235) return y;
    }
  }
  return height - 1;
}

/**
 * Options: trimBottom cuts the empty paper under the last page's content, so a
 * short standard invoice makes a short picture. The PDF itself stays A4.
 */
export async function pdfToImage(pdf: Buffer, format: "png" | "jpeg", options: { trimBottom?: boolean } = {}): Promise<Buffer> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  // Load the pdf.js worker code in this process. Importing it here also makes sure
  // the hosting bundle includes the file, which it otherwise leaves out.
  const g = globalThis as { pdfjsWorker?: unknown };
  if (!g.pdfjsWorker) g.pdfjsWorker = await import("pdfjs-dist/legacy/build/pdf.worker.mjs");
  // Fonts are drawn as shapes (no system fonts), so the picture matches the PDF exactly.
  // Every invoice font travels inside the PDF; the standard font files are only a fallback.
  const task = pdfjs.getDocument({
    data: new Uint8Array(pdf),
    standardFontDataUrl: path.join(process.cwd(), "node_modules", "pdfjs-dist", "standard_fonts") + path.sep,
    useSystemFonts: false,
    disableFontFace: true,
    verbosity: 0,
  });
  const doc = await task.promise;
  try {
    const rendered: { canvas: Canvas; width: number; height: number }[] = [];
    for (let n = 1; n <= doc.numPages; n += 1) {
      const page = await doc.getPage(n);
      const viewport = page.getViewport({ scale: SCALE });
      const width = Math.ceil(viewport.width);
      const height = Math.ceil(viewport.height);
      const canvas: Canvas = createCanvas(width, height);
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, width, height);
      await page.render({
        canvas: canvas as unknown as HTMLCanvasElement & never,
        canvasContext: ctx as unknown as CanvasRenderingContext2D,
        viewport,
        background: "#ffffff",
      }).promise;
      rendered.push({ canvas, width, height });
      page.cleanup();
    }
    if (options.trimBottom) {
      const last = rendered[rendered.length - 1];
      last.height = Math.min(last.height, lastInkRow(last.canvas, last.width, last.height) + 1 + TRIM_MARGIN);
    }
    const width = Math.max(...rendered.map((r) => r.width));
    const height = rendered.reduce((sum, r) => sum + r.height, 0) + GAP * (rendered.length - 1);
    const out = createCanvas(width, height);
    const ctx = out.getContext("2d");
    ctx.fillStyle = rendered.length > 1 ? "#d9d9d9" : "#ffffff";
    ctx.fillRect(0, 0, width, height);
    let y = 0;
    for (const r of rendered) {
      ctx.drawImage(r.canvas, 0, 0, r.width, r.height, 0, y, r.width, r.height);
      y += r.height + GAP;
    }
    return format === "png" ? out.encode("png") : out.encode("jpeg", 92);
  } finally {
    await task.destroy();
  }
}
