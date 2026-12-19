import { NextResponse } from "next/server";

export const runtime = "nodejs";

interface MakeRealBody {
  imageBase64?: string;
  layoutSummary?: string;
  promptHint?: string;
  apiKeyOverride?: string;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildFallbackInteractiveHtml(
  layoutSummary: string,
  promptHint: string
): { title: string; html: string } {
  const extractedLabels = Array.from(
    layoutSummary.matchAll(/text="([^"]+)"/g),
    (m) => m[1].trim()
  ).filter(Boolean);

  const title =
    extractedLabels[0]?.slice(0, 42) ||
    promptHint.trim().slice(0, 42) ||
    "Interactive Sketch Prototype";

  const cards =
    extractedLabels.slice(1, 7).length > 0
      ? extractedLabels.slice(1, 7)
      : [
          "Primary Action & Metric Overview",
          "Interactive Filter Controls",
          "Live Task & Status Panel",
          "Quick Feedback & Submit Flow",
        ];

  const cardsMarkup = cards
    .map(
      (label, i) => `
      <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-xs hover:border-indigo-400 transition">
        <div class="flex items-center justify-between gap-2 mb-2">
          <span class="text-[11px] font-semibold uppercase tracking-wider text-indigo-600">Module 0${i + 1}</span>
          <button onclick="toggleDone(this)" class="px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-700 hover:bg-indigo-600 hover:text-white transition">Active</button>
        </div>
        <h3 class="text-sm font-semibold text-slate-900 mb-1">${escapeHtml(label)}</h3>
        <p class="text-xs text-slate-500">Generated directly from your canvas wireframe layout. Click controls to test interaction.</p>
      </div>`
    )
    .join("\n");

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-[#f8f8f6] text-slate-900 antialiased p-5 min-h-screen">
  <div class="max-w-3xl mx-auto space-y-5">
    <header class="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
      <div>
        <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[11px] font-semibold">Make Real · Live Prototype</span>
        <h1 class="text-xl font-bold tracking-tight text-slate-900 mt-1">${escapeHtml(title)}</h1>
      </div>
      <div class="flex items-center gap-2">
        <input id="searchBox" oninput="filterCards(this.value)" placeholder="Filter items..." class="h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs focus:outline-none focus:border-indigo-500" />
        <button onclick="addQuickItem()" class="h-9 px-3.5 rounded-lg bg-[#3859ff] hover:bg-[#2d4be0] text-white text-xs font-semibold transition">+ Add Item</button>
      </div>
    </header>

    <div id="cardGrid" class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
      ${cardsMarkup}
    </div>

    <footer class="rounded-xl bg-white border border-slate-200 p-4 flex items-center justify-between gap-3">
      <div class="text-xs text-slate-600">
        Interactive actions tested: <strong id="clickCounter" class="text-slate-900">0</strong>
      </div>
      <button onclick="showToast()" class="h-8 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition">Run Primary Action</button>
    </footer>
  </div>

  <div id="toast" class="fixed bottom-4 right-4 hidden px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium shadow-lg">Prototype action triggered!</div>

  <script>
    let clicks = 0;
    function bump() {
      clicks++;
      document.getElementById('clickCounter').textContent = String(clicks);
    }
    function toggleDone(btn) {
      bump();
      const isDone = btn.dataset.done === '1';
      btn.dataset.done = isDone ? '0' : '1';
      btn.textContent = isDone ? 'Active' : 'Completed ✓';
      btn.className = isDone
        ? 'px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-700 hover:bg-indigo-600 hover:text-white transition'
        : 'px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-100 text-emerald-800 transition';
    }
    function filterCards(q) {
      const term = q.trim().toLowerCase();
      document.querySelectorAll('#cardGrid > div').forEach((el) => {
        el.style.display = !term || el.textContent.toLowerCase().includes(term) ? '' : 'none';
      });
    }
    function addQuickItem() {
      bump();
      const grid = document.getElementById('cardGrid');
      const n = grid.children.length + 1;
      const div = document.createElement('div');
      div.className = 'rounded-xl border border-slate-200 bg-white p-4 shadow-xs';
      div.innerHTML = '<div class="flex items-center justify-between mb-2"><span class="text-[11px] font-semibold uppercase tracking-wider text-indigo-600">Module 0' + n + '</span><button onclick="toggleDone(this)" class="px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-700">Active</button></div><h3 class="text-sm font-semibold text-slate-900">New Interactive Component #' + n + '</h3><p class="text-xs text-slate-500 mt-1">Added live inside Memo Sandbox.</p>';
      grid.appendChild(div);
    }
    function showToast() {
      bump();
      const t = document.getElementById('toast');
      t.classList.remove('hidden');
      setTimeout(() => t.classList.add('hidden'), 1800);
    }
  </script>
</body>
</html>`;

  return { title, html };
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as MakeRealBody;
    const imageBase64 = typeof body.imageBase64 === "string" ? body.imageBase64 : "";
    const layoutSummary =
      typeof body.layoutSummary === "string" ? body.layoutSummary : "";
    const promptHint =
      typeof body.promptHint === "string" ? body.promptHint.trim() : "";

    if (!imageBase64 && !layoutSummary) {
      return NextResponse.json(
        { error: "Select at least one sketch, frame, shape, or text item first." },
        { status: 400 }
      );
    }

    const apiKey =
      body.apiKeyOverride?.trim() ||
      process.env.GEMINI_API_KEY ||
      process.env.GOOGLE_AI_API_KEY ||
      "";

    if (!apiKey) {
      const fb = buildFallbackInteractiveHtml(layoutSummary, promptHint);
      return NextResponse.json({
        title: fb.title,
        html: fb.html,
        source: "fallback",
      });
    }

    const instruction = `You are an expert senior frontend product designer and engineer ("Make Real" Sketch-to-UI engine).
Look closely at the attached wireframe/sketch image AND the spatial layout notes below.
Turn this sketch into a clean, modern, genuinely INTERACTIVE single-file HTML5 + Tailwind CSS + vanilla JavaScript prototype.

Rules:
- Use <script src="https://cdn.tailwindcss.com"></script> in <head>.
- Make buttons, tabs, inputs, toggles, filters, or forms actually WORK with inline vanilla JS!
- Match the layout, hierarchy, sections, and labels shown in the sketch.
- Keep design crisp, high-craft, editorial (clean light surface #f8f8f6 or #ffffff, crisp borders, #3859ff accent, zero neon AI slop).
- Return ONLY JSON matching: { "title": "Short app title", "html": "<!doctype html>..." }

Spatial Layout Notes:
${layoutSummary.slice(0, 5000)}

${promptHint ? `Extra User Direction: ${promptHint}` : ""}`;

    const parts: Array<
      | { text: string }
      | { inlineData: { mimeType: string; data: string } }
    > = [{ text: instruction }];

    if (imageBase64) {
      parts.push({
        inlineData: {
          mimeType: "image/png",
          data: imageBase64,
        },
      });
    }

    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts }],
          generationConfig: {
            temperature: 0.35,
            responseMimeType: "application/json",
          },
        }),
      }
    );

    if (!geminiRes.ok) {
      const fb = buildFallbackInteractiveHtml(layoutSummary, promptHint);
      return NextResponse.json({
        title: fb.title,
        html: fb.html,
        source: "fallback",
      });
    }

    const data = (await geminiRes.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    const rawText =
      data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ??
      "";
    const cleaned = rawText
      .trim()
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/```$/i, "")
      .trim();

    try {
      const parsed = JSON.parse(cleaned) as { title?: string; html?: string };
      if (typeof parsed.html === "string" && parsed.html.includes("<")) {
        return NextResponse.json({
          title:
            typeof parsed.title === "string" && parsed.title.trim()
              ? parsed.title.trim().slice(0, 64)
              : "Live UI Prototype",
          html: parsed.html,
          source: "gemini",
        });
      }
    } catch {
      // Fall through to deterministic fallback
    }

    const fb = buildFallbackInteractiveHtml(layoutSummary, promptHint);
    return NextResponse.json({
      title: fb.title,
      html: fb.html,
      source: "fallback",
    });
  } catch {
    const fb = buildFallbackInteractiveHtml("", "");
    return NextResponse.json({
      title: fb.title,
      html: fb.html,
      source: "fallback",
    });
  }
}
