import { NextResponse, type NextRequest } from "next/server";

export type IllustrationStyle = "flat" | "line" | "isometric" | "sticker";

const GEMINI_MODELS = [
  "gemini-2.5-flash",
  "gemini-2.0-flash",
  "gemini-flash-lite-latest",
];

function sanitizeSvg(raw: string): string | null {
  const match = raw.match(/<svg[\s\S]*?<\/svg>/i);
  if (!match) return null;
  let svg = match[0];
  // Strip unsafe tags and inline event handlers
  svg = svg
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, "")
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/javascript:/gi, "");
  if (!/xmlns=/.test(svg)) {
    svg = svg.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  if (!/viewBox=/.test(svg)) {
    svg = svg.replace("<svg", '<svg viewBox="0 0 320 320"');
  }
  return svg;
}

function buildFallbackSvg(prompt: string, style: IllustrationStyle): string {
  const label = (prompt.trim() || "Idea").slice(0, 22).replace(/[<>&"]/g, "");
  const lowered = prompt.toLowerCase();

  if (lowered.includes("rocket") || lowered.includes("launch")) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320" fill="none">
  <circle cx="160" cy="160" r="126" fill="#EEF2FF"/>
  <path d="M160 54C194 86 212 132 204 190H116C108 132 126 86 160 54Z" fill="#FFFFFF" stroke="#1C1C1E" stroke-width="6" stroke-linejoin="round"/>
  <path d="M160 54C178 72 190 92 196 112H124C130 92 142 72 160 54Z" fill="#3859FF" stroke="#1C1C1E" stroke-width="6" stroke-linejoin="round"/>
  <circle cx="160" cy="144" r="20" fill="#FFD02F" stroke="#1C1C1E" stroke-width="6"/>
  <path d="M116 164L84 202L118 200Z" fill="#FF6B6B" stroke="#1C1C1E" stroke-width="6" stroke-linejoin="round"/>
  <path d="M204 164L236 202L202 200Z" fill="#FF6B6B" stroke="#1C1C1E" stroke-width="6" stroke-linejoin="round"/>
  <path d="M138 206C142 234 152 248 160 258C168 248 178 234 182 206H138Z" fill="#FFD02F" stroke="#1C1C1E" stroke-width="5" stroke-linejoin="round"/>
</svg>`;
  }

  if (lowered.includes("cloud") || lowered.includes("server") || lowered.includes("db")) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320" fill="none">
  <circle cx="160" cy="160" r="122" fill="#F0FDF4"/>
  <path d="M104 166H222C242 166 256 152 256 134C256 118 244 105 228 103C221 78 198 60 170 60C138 60 112 84 109 114C90 116 76 130 76 148C76 158 88 166 104 166Z" fill="#FFFFFF" stroke="#1C1C1E" stroke-width="6" stroke-linejoin="round"/>
  <rect x="96" y="184" width="128" height="36" rx="10" fill="#3859FF" stroke="#1C1C1E" stroke-width="5"/>
  <rect x="96" y="230" width="128" height="36" rx="10" fill="#FFD02F" stroke="#1C1C1E" stroke-width="5"/>
  <circle cx="120" cy="202" r="5" fill="#FFFFFF"/>
  <circle cx="120" cy="248" r="5" fill="#1C1C1E"/>
</svg>`;
  }

  const strokeBg = style === "sticker" ? "#FFFFFF" : "none";
  const accent =
    style === "line"
      ? "#FFFFFF"
      : style === "isometric"
        ? "#6366F1"
        : "#FFD02F";

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320" fill="none">
  <rect x="28" y="42" width="264" height="236" rx="42" fill="${strokeBg}" stroke="${style === "sticker" ? "#1C1C1E" : "none"}" stroke-width="${style === "sticker" ? "8" : "0"}"/>
  <rect x="52" y="64" width="216" height="192" rx="30" fill="${accent}" stroke="#1C1C1E" stroke-width="6"/>
  <circle cx="116" cy="136" r="24" fill="#FFFFFF" stroke="#1C1C1E" stroke-width="6"/>
  <path d="M162 122H232M162 150H214" stroke="#1C1C1E" stroke-width="8" stroke-linecap="round"/>
  <rect x="86" y="186" width="148" height="40" rx="12" fill="#FFFFFF" stroke="#1C1C1E" stroke-width="5"/>
  <text x="160" y="211" text-anchor="middle" font-family="sans-serif" font-weight="700" font-size="15" fill="#1C1C1E">${label}</text>
</svg>`;
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      prompt?: string;
      style?: IllustrationStyle;
    };
    const prompt = (body.prompt || "").trim().slice(0, 320);
    const style: IllustrationStyle = body.style || "flat";

    if (!prompt) {
      return NextResponse.json(
        { error: "Prompt is required." },
        { status: 400 }
      );
    }

    const styleDesc: Record<IllustrationStyle, string> = {
      flat: "crisp modern editorial flat vector illustration with clean geometric shapes, bold #1C1C1E outlines (stroke-width 4-6), and harmonious accent palette (#3859FF, #FFD02F, #10B981, #FF6B6B)",
      line: "minimal clean monoline vector icon/illustration with #1C1C1E strokes (stroke-width 4.5) and subtle #EEF2FF / #FFD02F accent fills",
      isometric: "clean geometric isometric technical illustration with clear depth planes, crisp #1C1C1E strokes, and balanced indigo/amber/mint fills",
      sticker: "die-cut whiteboard vector sticker with a thick white outer border silhouette, playful expressive shapes, and clean bold outlines",
    };

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    let finalSvg: string | null = null;

    if (apiKey) {
      const instruction = `Create a single clean, transparent-background SVG illustration for a collaborative whiteboard.
Subject: ${prompt}
Style: ${styleDesc[style]}

Strict requirements:
- Output ONLY raw <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320">...</svg> with no markdown fences and no explanation.
- Transparent background (do NOT fill the entire 320x320 canvas with a rectangle).
- Keep all shapes centered inside x: 24..296, y: 24..296.
- No <script>, no <foreignObject>, no external image URLs, no event handlers.
- Use 8 to 26 well-crafted paths/shapes so it looks like a bespoke designer asset.`;

      for (const model of GEMINI_MODELS) {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 11000);
        try {
          const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
          const res = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: controller.signal,
            body: JSON.stringify({
              contents: [{ role: "user", parts: [{ text: instruction }] }],
              generationConfig: {
                temperature: 0.55,
                maxOutputTokens: 2048,
              },
            }),
          });
          clearTimeout(timeout);
          if (!res.ok) continue;
          const json = (await res.json()) as {
            candidates?: Array<{
              content?: { parts?: Array<{ text?: string }> };
            }>;
          };
          const rawText =
            json.candidates?.[0]?.content?.parts
              ?.map((p) => p.text || "")
              .join("") || "";
          const cleaned = sanitizeSvg(rawText);
          if (cleaned) {
            finalSvg = cleaned;
            break;
          }
        } catch {
          clearTimeout(timeout);
        }
      }
    }

    if (!finalSvg) {
      finalSvg = buildFallbackSvg(prompt, style);
    }

    const base64 = Buffer.from(finalSvg, "utf8").toString("base64");
    const dataUrl = `data:image/svg+xml;base64,${base64}`;

    return NextResponse.json({
      title: prompt.slice(0, 48),
      svg: finalSvg,
      dataUrl,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to generate illustration.",
      },
      { status: 500 }
    );
  }
}
