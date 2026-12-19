import type { CanvasWidget } from "@/types/memo";

export interface SketchCaptureResult {
  imageBase64: string;
  mimeType: "image/png";
  bounds: { x: number; y: number; width: number; height: number };
  layoutSummary: string;
  widgetCount: number;
}

/**
 * Renders the selected canvas widgets (frames, shapes, stickies, text, freehand pen strokes,
 * connectors) into a high-contrast PNG snapshot and structured spatial layout summary
 * ready for multimodal Sketch-to-Live-UI generation.
 */
export function captureWidgetsSketchSnapshot(
  selected: CanvasWidget[],
  allWidgets: CanvasWidget[]
): SketchCaptureResult | null {
  if (selected.length === 0) return null;

  // Include children of any selected frames automatically
  const selectedIds = new Set(selected.map((w) => w.id));
  const included: CanvasWidget[] = [...selected];
  for (const w of allWidgets) {
    if (
      w.parent_frame_id &&
      selectedIds.has(w.parent_frame_id) &&
      !selectedIds.has(w.id)
    ) {
      selectedIds.add(w.id);
      included.push(w);
    }
  }

  const spatial = included.filter((w) => w.type !== "connector");
  if (spatial.length === 0) return null;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const w of spatial) {
    minX = Math.min(minX, w.x);
    minY = Math.min(minY, w.y);
    maxX = Math.max(maxX, w.x + Math.max(24, w.width));
    maxY = Math.max(maxY, w.y + Math.max(24, w.height));
  }

  const pad = 28;
  const worldW = Math.max(200, maxX - minX + pad * 2);
  const worldH = Math.max(160, maxY - minY + pad * 2);
  const maxDim = 1120;
  const scale = Math.min(1.5, maxDim / Math.max(worldW, worldH));

  const canvasW = Math.max(240, Math.round(worldW * scale));
  const canvasH = Math.max(180, Math.round(worldH * scale));

  let imageBase64 = "";

  if (typeof document !== "undefined") {
    const canvas = document.createElement("canvas");
    canvas.width = canvasW;
    canvas.height = canvasH;
    const ctx = canvas.getContext("2d");

    if (ctx) {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvasW, canvasH);

      // Subtle wireframe reference grid
      ctx.strokeStyle = "rgba(15, 23, 42, 0.05)";
      ctx.lineWidth = 1;
      const step = Math.max(18, Math.round(32 * scale));
      for (let gx = 0; gx < canvasW; gx += step) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, canvasH);
        ctx.stroke();
      }
      for (let gy = 0; gy < canvasH; gy += step) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(canvasW, gy);
        ctx.stroke();
      }

      const tx = (wx: number) => (wx - minX + pad) * scale;
      const ty = (wy: number) => (wy - minY + pad) * scale;

      const sorted = [...included].sort((a, b) => a.z_index - b.z_index);

      for (const w of sorted) {
        const rx = tx(w.x);
        const ry = ty(w.y);
        const rw = Math.max(8, w.width * scale);
        const rh = Math.max(8, w.height * scale);

        if (w.type === "pen" && Array.isArray(w.style.points) && w.style.points.length >= 2) {
          ctx.save();
          ctx.strokeStyle = w.style.stroke || "#1c1c1e";
          ctx.lineWidth = Math.max(2, (w.style.strokeWidth || 3) * scale);
          ctx.lineCap = "round";
          ctx.lineJoin = "round";
          ctx.beginPath();
          w.style.points.forEach(([px, py], idx) => {
            const cx = tx(w.x + px);
            const cy = ty(w.y + py);
            if (idx === 0) ctx.moveTo(cx, cy);
            else ctx.lineTo(cx, cy);
          });
          ctx.stroke();
          ctx.restore();
          continue;
        }

        if (w.type === "connector") {
          const sx = tx(w.x);
          const sy = ty(w.y);
          const ex = tx(w.style.endX ?? w.x + 120);
          const ey = ty(w.style.endY ?? w.y);
          ctx.save();
          ctx.strokeStyle = w.style.stroke || "#334155";
          ctx.lineWidth = Math.max(2, 2.5 * scale);
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(ex, ey);
          ctx.stroke();
          ctx.restore();
          continue;
        }

        ctx.save();
        const fill =
          w.type === "frame"
            ? w.style.fill || "#f8fafc"
            : w.type === "text"
              ? "transparent"
              : w.style.fill || "#fff9b1";
        const stroke =
          w.style.stroke ||
          (w.type === "frame"
            ? "#94a3b8"
            : w.type === "text"
              ? "transparent"
              : "#334155");

        if (fill !== "transparent") {
          ctx.fillStyle = fill;
          ctx.beginPath();
          if (w.type === "shape" && w.style.variant === "circle") {
            ctx.ellipse(rx + rw / 2, ry + rh / 2, rw / 2, rh / 2, 0, 0, Math.PI * 2);
          } else {
            ctx.roundRect(rx, ry, rw, rh, w.style.borderRadius ? Math.min(20, w.style.borderRadius * scale) : 8);
          }
          ctx.fill();
        }

        if (stroke !== "transparent") {
          ctx.strokeStyle = stroke;
          ctx.lineWidth = Math.max(1.5, (w.style.strokeWidth || 2) * scale);
          ctx.beginPath();
          if (w.type === "shape" && w.style.variant === "circle") {
            ctx.ellipse(rx + rw / 2, ry + rh / 2, rw / 2, rh / 2, 0, 0, Math.PI * 2);
          } else {
            ctx.roundRect(rx, ry, rw, rh, w.style.borderRadius ? Math.min(20, w.style.borderRadius * scale) : 8);
          }
          ctx.stroke();
        }

        const label = (w.content || "").trim();
        if (label) {
          ctx.fillStyle = w.style.textColor || "#0f172a";
          const fontPx = Math.max(11, Math.min(26, (w.style.fontSize || 15) * scale));
          ctx.font = `600 ${Math.round(fontPx)}px system-ui, -apple-system, sans-serif`;
          ctx.textBaseline = "top";
          const lines = label.split("\n").slice(0, 4);
          lines.forEach((line, idx) => {
            ctx.fillText(
              line.slice(0, 48),
              rx + 10 * scale,
              ry + 10 * scale + idx * (fontPx * 1.25),
              Math.max(40, rw - 20 * scale)
            );
          });
        }
        ctx.restore();
      }

      const dataUrl = canvas.toDataURL("image/png");
      imageBase64 = dataUrl.replace(/^data:image\/png;base64,/, "");
    }
  }

  const layoutLines = spatial
    .sort((a, b) => a.y - b.y || a.x - b.x)
    .slice(0, 45)
    .map((w) => {
      const rx = Math.round(w.x - minX);
      const ry = Math.round(w.y - minY);
      const rw = Math.round(w.width);
      const rh = Math.round(w.height);
      const txt = (w.content || "").replace(/\s+/g, " ").trim().slice(0, 120);
      return `- [${w.type}${w.style.variant ? `:${w.style.variant}` : ""}] pos(${rx},${ry}) size(${rw}x${rh}) fill=${w.style.fill || "none"} text="${txt}"`;
    });

  return {
    imageBase64,
    mimeType: "image/png",
    bounds: {
      x: Math.round(minX),
      y: Math.round(minY),
      width: Math.round(maxX - minX),
      height: Math.round(maxY - minY),
    },
    layoutSummary: layoutLines.join("\n"),
    widgetCount: included.length,
  };
}
