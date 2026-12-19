import { NextResponse, type NextRequest } from "next/server";

interface ClusterInputItem {
  id: string;
  text: string;
}

interface ClusterRequestBody {
  items?: ClusterInputItem[];
  boardTitle?: string;
}

export interface AffinityClusterResult {
  clusters: Array<{
    title: string;
    color: string;
    summary: string;
    itemIds: string[];
  }>;
  executiveSummary: {
    title: string;
    keyThemes: string[];
    nextActions: string[];
  };
  fallback?: boolean;
}

const GEMINI_MODELS = [
  "gemini-2.5-flash",
  "gemini-2.0-flash",
  "gemini-flash-lite-latest",
];

const CLUSTER_COLORS = [
  "#eef2ff",
  "#ecfdf5",
  "#fefce8",
  "#fdf2f8",
  "#fff7ed",
  "#f0f9ff",
];

const STOP_WORDS = new Set([
  "the",
  "and",
  "for",
  "with",
  "that",
  "this",
  "from",
  "have",
  "will",
  "into",
  "your",
  "about",
  "more",
  "need",
  "make",
  "yang",
  "dan",
  "untuk",
  "dari",
  "dengan",
  "pada",
  "atau",
  "bisa",
  "agar",
  "kita",
  "kami",
  "tidak",
  "sudah",
  "juga",
  "akan",
]);

function extractKeywords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
}

function buildDeterministicClusters(
  items: ClusterInputItem[]
): AffinityClusterResult {
  const buckets = new Map<
    string,
    { label: string; items: ClusterInputItem[] }
  >();

  // Count document frequencies to pick representative theme words
  const freq = new Map<string, number>();
  const itemWords = new Map<string, string[]>();
  for (const item of items) {
    const words = Array.from(new Set(extractKeywords(item.text)));
    itemWords.set(item.id, words);
    for (const w of words) {
      freq.set(w, (freq.get(w) ?? 0) + 1);
    }
  }

  for (const item of items) {
    const words = itemWords.get(item.id) ?? [];
    let bestWord = "";
    let bestScore = 0;
    for (const w of words) {
      const f = freq.get(w) ?? 0;
      if (f > bestScore) {
        bestScore = f;
        bestWord = w;
      }
    }
    const key = bestScore >= 2 && bestWord ? bestWord : "general";
    const label =
      key === "general"
        ? "General Insights"
        : key.charAt(0).toUpperCase() + key.slice(1);
    const existing = buckets.get(key) ?? { label, items: [] };
    existing.items.push(item);
    buckets.set(key, existing);
  }

  // Cap at 5 clusters by merging tiny singletons into General
  const sorted = Array.from(buckets.values()).sort(
    (a, b) => b.items.length - a.items.length
  );
  const top = sorted.slice(0, 4);
  const rest = sorted.slice(4).flatMap((b) => b.items);
  if (rest.length > 0) {
    top.push({ label: "Other Notes", items: rest });
  }

  const clusters = top.map((b, idx) => ({
    title: b.label,
    color: CLUSTER_COLORS[idx % CLUSTER_COLORS.length],
    summary: `${b.items.length} related note${b.items.length === 1 ? "" : "s"} grouped around ${b.label.toLowerCase()}.`,
    itemIds: b.items.map((i) => i.id),
  }));

  return {
    clusters,
    executiveSummary: {
      title: "Brainstorm Synthesis",
      keyThemes: clusters.map(
        (c) => `${c.title} (${c.itemIds.length} notes) — ${c.summary}`
      ),
      nextActions: [
        "Review each cluster and vote on the top 2 priorities.",
        "Assign owners to turn leading ideas into sprint tasks.",
        "Archive or merge duplicate notes.",
      ],
    },
    fallback: true,
  };
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as ClusterRequestBody;
    const rawItems = Array.isArray(body.items) ? body.items : [];
    const items: ClusterInputItem[] = rawItems
      .map((i) => ({
        id: String(i.id ?? "").trim(),
        text: String(i.text ?? "").trim().slice(0, 260),
      }))
      .filter((i) => i.id.length > 0 && i.text.length > 0)
      .slice(0, 48);

    if (items.length < 2) {
      return NextResponse.json(
        { error: "Select at least 2 sticky notes with text to cluster." },
        { status: 400 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json(buildDeterministicClusters(items));
    }

    const validIdSet = new Set(items.map((i) => i.id));
    const listText = items
      .map((item, idx) => `${idx + 1}. [id="${item.id}"] ${item.text}`)
      .join("\n");

    const prompt = `You are a product design facilitator clustering brainstorming sticky notes from the board "${String(body.boardTitle ?? "Memo Board").slice(0, 80)}".
Group EVERY sticky note ID below into 2 to 5 clear, mutually exclusive thematic clusters.
Match the primary language used in the sticky notes.

Sticky notes:
${listText}

Return ONLY valid JSON with this exact shape:
{
  "clusters": [
    {
      "title": "Short Theme Title (2-4 words)",
      "summary": "1 concise sentence summarizing this theme",
      "itemIds": ["id1", "id2"]
    }
  ],
  "executiveSummary": {
    "title": "Executive Synthesis",
    "keyThemes": ["Bullet 1", "Bullet 2", "Bullet 3"],
    "nextActions": ["Action 1", "Action 2", "Action 3"]
  }
}`;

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
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.35,
              maxOutputTokens: 1400,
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
          data.candidates?.[0]?.content?.parts
            ?.map((p) => p.text || "")
            .join("") || "";
        const start = raw.indexOf("{");
        const end = raw.lastIndexOf("}");
        if (start === -1 || end <= start) continue;

        const parsed = JSON.parse(raw.slice(start, end + 1)) as {
          clusters?: Array<{
            title?: string;
            summary?: string;
            itemIds?: unknown[];
          }>;
          executiveSummary?: {
            title?: string;
            keyThemes?: unknown[];
            nextActions?: unknown[];
          };
        };

        if (!Array.isArray(parsed.clusters) || parsed.clusters.length === 0) {
          continue;
        }

        // Ensure every sticky ID appears exactly once
        const assigned = new Set<string>();
        const normalizedClusters = parsed.clusters
          .map((c, idx) => {
            const ids = Array.isArray(c.itemIds)
              ? c.itemIds
                  .map((x) => String(x))
                  .filter((id) => validIdSet.has(id) && !assigned.has(id))
              : [];
            ids.forEach((id) => assigned.add(id));
            return {
              title: String(c.title ?? `Theme ${idx + 1}`).trim().slice(0, 60),
              color: CLUSTER_COLORS[idx % CLUSTER_COLORS.length],
              summary: String(c.summary ?? "").trim().slice(0, 200),
              itemIds: ids,
            };
          })
          .filter((c) => c.itemIds.length > 0);

        const missingIds = items
          .map((i) => i.id)
          .filter((id) => !assigned.has(id));
        if (missingIds.length > 0) {
          if (normalizedClusters.length > 0) {
            normalizedClusters[normalizedClusters.length - 1].itemIds.push(
              ...missingIds
            );
          } else {
            normalizedClusters.push({
              title: "Grouped Notes",
              color: CLUSTER_COLORS[0],
              summary: "Clustered brainstorm notes.",
              itemIds: missingIds,
            });
          }
        }

        if (normalizedClusters.length > 0) {
          const result: AffinityClusterResult = {
            clusters: normalizedClusters,
            executiveSummary: {
              title:
                String(
                  parsed.executiveSummary?.title ?? "Brainstorm Synthesis"
                ).trim() || "Brainstorm Synthesis",
              keyThemes: Array.isArray(parsed.executiveSummary?.keyThemes)
                ? parsed.executiveSummary.keyThemes
                    .map((s) => String(s).trim())
                    .filter(Boolean)
                    .slice(0, 6)
                : normalizedClusters.map((c) => `${c.title}: ${c.summary}`),
              nextActions: Array.isArray(parsed.executiveSummary?.nextActions)
                ? parsed.executiveSummary.nextActions
                    .map((s) => String(s).trim())
                    .filter(Boolean)
                    .slice(0, 5)
                : ["Prioritize top clusters and assign next owners."],
            },
            fallback: false,
          };
          return NextResponse.json(result);
        }
      } catch {
        clearTimeout(timeout);
      }
    }

    return NextResponse.json(buildDeterministicClusters(items));
  } catch {
    return NextResponse.json(
      { error: "Failed to cluster sticky notes." },
      { status: 500 }
    );
  }
}
