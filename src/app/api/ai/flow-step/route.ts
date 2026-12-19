import { NextResponse, type NextRequest } from "next/server";
import type { FlowTargetFormat } from "@/types/memo";

interface FlowStepRequestBody {
  stepTitle?: string;
  prompt?: string;
  targetFormat?: FlowTargetFormat;
  upstreamLines?: string[];
}

const GEMINI_MODELS = [
  "gemini-2.5-flash",
  "gemini-2.0-flash",
  "gemini-flash-lite-latest",
];

function extractJsonObject(raw: string): Record<string, unknown> | null {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(candidate.slice(start, end + 1)) as Record<
      string,
      unknown
    >;
  } catch {
    return null;
  }
}

function buildSchemaPrompt(
  targetFormat: FlowTargetFormat,
  stepTitle: string,
  userPrompt: string,
  upstreamLines: string[]
): string {
  const contextBlock =
    upstreamLines.length > 0
      ? upstreamLines.map((line, i) => `${i + 1}. ${line}`).join("\n")
      : "1. Collaborative product workspace\n2. Real-time team execution\n3. Automated milestone tracking";

  const schemaHint =
    targetFormat === "table"
      ? `Return ONLY valid JSON:
{
  "title": "Short table title",
  "rows": [
    { "item": "Concrete deliverable", "owner": "Role/Team", "priority": "High" | "Medium" | "Low", "status": "Todo" | "In Progress" | "Done" }
  ]
} (4 to 6 rows)`
      : targetFormat === "doc"
        ? `Return ONLY valid JSON:
{
  "title": "Document title",
  "subtitle": "One-line subtitle",
  "blocks": [
    { "kind": "heading" | "paragraph" | "todo", "text": "..." }
  ]
} (6 to 9 structured blocks)`
        : targetFormat === "kanban"
          ? `Return ONLY valid JSON:
{
  "title": "Kanban board title",
  "todo": [{ "text": "Task description", "tag": "Short tag" }],
  "inProgress": [{ "text": "Task description", "tag": "Short tag" }],
  "done": [{ "text": "Task description", "tag": "Short tag" }]
}`
          : targetFormat === "diagram"
            ? `Return ONLY valid JSON:
{
  "title": "Diagram title",
  "mermaid": "flowchart TD\\n  n1([\\"Start\\"]) --> n2[\\"Step\\"]\\n  ..."
} (6 to 9 clean flowchart TD nodes with short labels)`
            : targetFormat === "sticky"
              ? `Return ONLY valid JSON:
{
  "title": "Short headline",
  "summary": "Concise 3-5 bullet executive synthesis separated by newlines"
}`
              : targetFormat === "kpi_card"
                ? `Return ONLY valid JSON:
{
  "title": "KPI Card title",
  "metricLabel": "Short KPI metric name",
  "value": "42",
  "prefix": "",
  "suffix": "%",
  "delta": "+14%",
  "deltaPositive": true,
  "sparkline": [18, 24, 29, 34, 38, 42]
}`
                : `Return ONLY valid JSON:
{
  "title": "Prototype title",
  "appName": "Short app name",
  "screens": [
    { "title": "Screen name", "hero": "Headline", "items": ["Component 1", "Component 2", "Component 3"], "cta": "Button label" }
  ]
} (2 to 3 screens)`;

  return `You are an AI Flow Pipeline node on a collaborative visual canvas.
Step Title: ${stepTitle}
Step Instruction: ${userPrompt}

Upstream Canvas Context:
${contextBlock}

Synthesize the upstream context according to the Step Instruction. Keep language matching the upstream context or Step Instruction.
${schemaHint}`;
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as FlowStepRequestBody;
    const targetFormat: FlowTargetFormat = body.targetFormat || "table";
    const stepTitle = (body.stepTitle || "Flow Step").slice(0, 120);
    const userPrompt = (
      body.prompt || "Synthesize upstream canvas items into structured output."
    ).slice(0, 1000);
    const upstreamLines = Array.isArray(body.upstreamLines)
      ? body.upstreamLines
          .map((s) => String(s).trim())
          .filter(Boolean)
          .slice(0, 24)
      : [];

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json({ fallback: true });
    }

    const promptText = buildSchemaPrompt(
      targetFormat,
      stepTitle,
      userPrompt,
      upstreamLines
    );

    for (const model of GEMINI_MODELS) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 9500);
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: promptText }] }],
            generationConfig: {
              temperature: 0.35,
              maxOutputTokens: 1200,
              responseMimeType: "application/json",
            },
          }),
        });
        clearTimeout(timeout);
        if (!res.ok) continue;

        const data = (await res.json()) as {
          candidates?: Array<{
            content?: { parts?: Array<{ text?: string }> };
          }>;
        };
        const rawText =
          data.candidates?.[0]?.content?.parts
            ?.map((p) => p.text || "")
            .join("") || "";
        const parsed = extractJsonObject(rawText);
        if (parsed) {
          return NextResponse.json({ fallback: false, data: parsed, model });
        }
      } catch {
        clearTimeout(timeout);
      }
    }

    return NextResponse.json({ fallback: true });
  } catch {
    return NextResponse.json({ fallback: true });
  }
}
