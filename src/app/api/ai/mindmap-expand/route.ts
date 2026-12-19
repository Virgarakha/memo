import { NextResponse, type NextRequest } from "next/server";

interface MindMapExpandBody {
  topic?: string;
  rootTopic?: string;
  existingChildren?: string[];
}

const GEMINI_MODELS = [
  "gemini-2.5-flash",
  "gemini-2.0-flash",
  "gemini-flash-lite-latest",
];

function buildFallbackIdeas(topic: string): string[] {
  const clean = topic.trim() || "Topic";
  return [
    `${clean} · Key Drivers`,
    `${clean} · Risks & Constraints`,
    `${clean} · Quick Wins`,
    `${clean} · Success Metrics`,
  ];
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as MindMapExpandBody;
    const topic = String(body.topic ?? "").trim().slice(0, 140) || "Product Strategy";
    const rootTopic = String(body.rootTopic ?? "").trim().slice(0, 140);
    const existing = Array.isArray(body.existingChildren)
      ? body.existingChildren.map((s) => String(s).trim()).filter(Boolean).slice(0, 12)
      : [];

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json({ ideas: buildFallbackIdeas(topic), fallback: true });
    }

    const prompt = `Generate 4 concise, distinct child mind-map sub-topics (2 to 5 words each) branching from "${topic}".${
      rootTopic && rootTopic !== topic ? ` Overall central topic: "${rootTopic}".` : ""
    }${
      existing.length > 0 ? ` Avoid duplicating existing branches: ${existing.join(", ")}.` : ""
    }
Match the language of "${topic}".
Return ONLY valid JSON: { "ideas": ["Sub-topic 1", "Sub-topic 2", "Sub-topic 3", "Sub-topic 4"] }`;

    for (const model of GEMINI_MODELS) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.55,
              maxOutputTokens: 320,
              responseMimeType: "application/json",
            },
          }),
        });
        clearTimeout(timeout);
        if (!res.ok) continue;

        const data = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const raw =
          data.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";
        const start = raw.indexOf("{");
        const end = raw.lastIndexOf("}");
        if (start !== -1 && end > start) {
          const parsed = JSON.parse(raw.slice(start, end + 1)) as {
            ideas?: unknown[];
          };
          if (Array.isArray(parsed.ideas) && parsed.ideas.length > 0) {
            const cleanIdeas = parsed.ideas
              .map((i) => String(i).trim())
              .filter(Boolean)
              .slice(0, 4);
            if (cleanIdeas.length > 0) {
              return NextResponse.json({ ideas: cleanIdeas, fallback: false });
            }
          }
        }
      } catch {
        clearTimeout(timeout);
      }
    }

    return NextResponse.json({ ideas: buildFallbackIdeas(topic), fallback: true });
  } catch {
    return NextResponse.json({
      ideas: buildFallbackIdeas("Idea"),
      fallback: true,
    });
  }
}
