import {
  resolveConnectorEndpoints,
  serializeBoardToSvg,
} from "@/lib/canvas-geometry";
import type { CanvasWidget } from "@/types/memo";

function collectFrameWidgets(
  frame: CanvasWidget,
  allWidgets: CanvasWidget[]
): CanvasWidget[] {
  const widgetMap = new Map(allWidgets.map((w) => [w.id, w]));
  const fx1 = frame.x;
  const fy1 = frame.y;
  const fx2 = frame.x + frame.width;
  const fy2 = frame.y + frame.height;

  const insideIds = new Set<string>([frame.id]);
  for (const w of allWidgets) {
    if (w.id === frame.id || w.type === "connector") continue;
    if (w.parent_frame_id === frame.id) {
      insideIds.add(w.id);
      continue;
    }
    if (!w.parent_frame_id) {
      const cx = w.x + w.width / 2;
      const cy = w.y + w.height / 2;
      if (cx >= fx1 && cx <= fx2 && cy >= fy1 && cy <= fy2) {
        insideIds.add(w.id);
      }
    }
  }

  for (const c of allWidgets) {
    if (c.type !== "connector") continue;
    if (
      c.parent_frame_id === frame.id ||
      (c.style.fromId && insideIds.has(c.style.fromId)) ||
      (c.style.toId && insideIds.has(c.style.toId))
    ) {
      insideIds.add(c.id);
      continue;
    }
    const { start, end } = resolveConnectorEndpoints(c, widgetMap);
    if (
      start.x >= fx1 &&
      start.x <= fx2 &&
      start.y >= fy1 &&
      start.y <= fy2 &&
      end.x >= fx1 &&
      end.x <= fx2 &&
      end.y >= fy1 &&
      end.y <= fy2
    ) {
      insideIds.add(c.id);
    }
  }

  return allWidgets.filter((w) => insideIds.has(w.id));
}

async function renderWidgetsToCanvas(
  title: string,
  widgets: CanvasWidget[],
  bgFill = "#ffffff"
): Promise<HTMLCanvasElement> {
  const { svg, width, height } = serializeBoardToSvg(title, widgets);
  const scale = Math.min(2, 3200 / Math.max(width, height, 1));
  const pxW = Math.max(320, Math.round(width * scale));
  const pxH = Math.max(200, Math.round(height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = pxW;
  canvas.height = pxH;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D tidak tersedia.");

  ctx.fillStyle = bgFill;
  ctx.fillRect(0, 0, pxW, pxH);

  const svgBlob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(svgBlob);

  await new Promise<void>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      ctx.drawImage(img, 0, 0, pxW, pxH);
      URL.revokeObjectURL(url);
      resolve();
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Gagal merender SVG ke kanvas."));
    };
    img.src = url;
  });

  return canvas;
}

interface PdfJpegPage {
  jpegBytes: Uint8Array;
  pxWidth: number;
  pxHeight: number;
  ptWidth: number;
  ptHeight: number;
}

/**
 * Pure TypeScript PDF 1.4 Multi-Page Generator using native DCTDecode (JPEG XObject) streams.
 * Produces a 100% standards-compliant .pdf Blob with exact xref byte offsets.
 */
function buildMultiPagePdfBlob(pages: PdfJpegPage[]): Blob {
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  let byteOffset = 0;

  function pushStr(str: string) {
    const bytes = encoder.encode(str);
    chunks.push(bytes);
    byteOffset += bytes.length;
  }

  function pushBytes(bytes: Uint8Array) {
    chunks.push(bytes);
    byteOffset += bytes.length;
  }

  const totalObjects = 2 + pages.length * 3;
  const offsets: number[] = new Array(totalObjects + 1).fill(0);

  // PDF Header + binary marker comment
  pushStr("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");

  // 1 0 obj: Catalog
  offsets[1] = byteOffset;
  pushStr("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

  // 2 0 obj: Pages Root
  const kidsRefs = pages.map((_, i) => `${3 + i * 3} 0 R`).join(" ");
  offsets[2] = byteOffset;
  pushStr(
    `2 0 obj\n<< /Type /Pages /Kids [ ${kidsRefs} ] /Count ${pages.length} >>\nendobj\n`
  );

  // Each page uses 3 objects: Page, Image XObject, and Content Stream
  pages.forEach((page, i) => {
    const pageObjId = 3 + i * 3;
    const imgObjId = pageObjId + 1;
    const contentObjId = pageObjId + 2;

    const ptW = Number(page.ptWidth.toFixed(2));
    const ptH = Number(page.ptHeight.toFixed(2));

    offsets[pageObjId] = byteOffset;
    pushStr(
      `${pageObjId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [ 0 0 ${ptW} ${ptH} ] /Resources << /XObject << /Im0 ${imgObjId} 0 R >> >> /Contents ${contentObjId} 0 R >>\nendobj\n`
    );

    offsets[imgObjId] = byteOffset;
    pushStr(
      `${imgObjId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${page.pxWidth} /Height ${page.pxHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${page.jpegBytes.length} >>\nstream\n`
    );
    pushBytes(page.jpegBytes);
    pushStr("\nendstream\nendobj\n");

    const drawCmd = `q\n${ptW} 0 0 ${ptH} 0 0 cm\n/Im0 Do\nQ\n`;
    const drawBytes = encoder.encode(drawCmd);
    offsets[contentObjId] = byteOffset;
    pushStr(
      `${contentObjId} 0 obj\n<< /Length ${drawBytes.length} >>\nstream\n`
    );
    pushBytes(drawBytes);
    pushStr("\nendstream\nendobj\n");
  });

  // Cross-reference (xref) table
  const xrefStart = byteOffset;
  pushStr(`xref\n0 ${totalObjects + 1}\n`);
  pushStr("0000000000 65535 f \n");
  for (let id = 1; id <= totalObjects; id++) {
    const padded = String(offsets[id]).padStart(10, "0");
    pushStr(`${padded} 00000 n \n`);
  }

  pushStr(
    `trailer\n<< /Size ${totalObjects + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`
  );

  return new Blob(chunks as BlobPart[], { type: "application/pdf" });
}

async function canvasToPdfPage(canvas: HTMLCanvasElement): Promise<PdfJpegPage> {
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Gagal membuat stream JPEG."))),
      "image/jpeg",
      0.92
    );
  });
  const buf = await blob.arrayBuffer();
  const jpegBytes = new Uint8Array(buf);

  // Fit page nicely around 842pt wide (A4 Landscape width) preserving exact aspect ratio
  const aspect = canvas.height / Math.max(1, canvas.width);
  const ptWidth = 842;
  const ptHeight = Math.max(240, Math.round(ptWidth * aspect));

  return {
    jpegBytes,
    pxWidth: canvas.width,
    pxHeight: canvas.height,
    ptWidth,
    ptHeight,
  };
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 700);
}

function slug(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "memo-board"
  );
}

/**
 * Exports all Frames/Slides on the board into a multi-page HD PDF document
 * (or exports the entire board as a 1-page PDF if no Frames exist).
 */
export async function exportBoardOrFramesToPdf(
  boardTitle: string,
  frames: CanvasWidget[],
  allWidgets: CanvasWidget[]
): Promise<void> {
  const pages: PdfJpegPage[] = [];

  if (frames.length > 0) {
    for (const frame of frames) {
      const scoped = collectFrameWidgets(frame, allWidgets);
      const canvas = await renderWidgetsToCanvas(
        frame.content || boardTitle,
        scoped,
        frame.style.fill || "#ffffff"
      );
      pages.push(await canvasToPdfPage(canvas));
    }
  } else {
    const canvas = await renderWidgetsToCanvas(
      boardTitle,
      allWidgets,
      "#f8f9fb"
    );
    pages.push(await canvasToPdfPage(canvas));
  }

  const pdfBlob = buildMultiPagePdfBlob(pages);
  triggerDownload(
    pdfBlob,
    frames.length > 0
      ? `${slug(boardTitle)}-slides.pdf`
      : `${slug(boardTitle)}.pdf`
  );
}

/**
 * Exports a single selected Frame/Slide as an HD PNG or single-page PDF.
 */
export async function exportSingleFrameAsset(
  boardTitle: string,
  frame: CanvasWidget,
  allWidgets: CanvasWidget[],
  format: "png" | "pdf"
): Promise<void> {
  const scoped = collectFrameWidgets(frame, allWidgets);
  const canvas = await renderWidgetsToCanvas(
    frame.content || boardTitle,
    scoped,
    frame.style.fill || "#ffffff"
  );
  const name = slug(frame.content || boardTitle);

  if (format === "png") {
    const pngBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error("Gagal export PNG."))),
        "image/png"
      );
    });
    triggerDownload(pngBlob, `${name}.png`);
    return;
  }

  const page = await canvasToPdfPage(canvas);
  const pdfBlob = buildMultiPagePdfBlob([page]);
  triggerDownload(pdfBlob, `${name}.pdf`);
}
