export type AiProviderId =
  | "server_default"
  | "gemini"
  | "openai"
  | "openrouter"
  | "ollama";

export interface AiProviderSettings {
  provider: AiProviderId;
  apiKey: string;
  model: string;
  baseUrl: string;
}

export interface AiProviderCatalogEntry {
  id: AiProviderId;
  name: string;
  shortBadge: string;
  tagline: string;
  requiresKey: boolean;
  supportsCustomBaseUrl?: boolean;
  defaultBaseUrl: string;
  defaultModel: string;
  suggestedModels: string[];
  keyPlaceholder: string;
  docsUrl: string;
}

export const AI_PROVIDER_STORAGE_KEY = "memo:ai-provider-settings-v1";

export const AI_PROVIDER_CATALOG: AiProviderCatalogEntry[] = [
  {
    id: "server_default",
    name: "Default",
    shortBadge: "Default",
    tagline: "Workspace server Gemini key.",
    requiresKey: false,
    defaultBaseUrl: "",
    defaultModel: "gemini-3.5-flash-lite",
    suggestedModels: [
      "gemini-3.5-flash-lite",
      "gemini-3.1-flash-lite",
      "gemini-2.5-flash",
    ],
    keyPlaceholder: "Managed by server",
    docsUrl: "https://aistudio.google.com/apikey",
  },
  {
    id: "gemini",
    name: "Gemini",
    shortBadge: "Gemini",
    tagline: "Google AI Studio personal API key.",
    requiresKey: true,
    defaultBaseUrl: "https://generativelanguage.googleapis.com/v1beta",
    defaultModel: "gemini-2.5-flash",
    suggestedModels: [
      "gemini-2.5-flash",
      "gemini-2.5-pro",
      "gemini-3.5-flash-lite",
      "gemini-2.0-flash",
    ],
    keyPlaceholder: "AIzaSy...",
    docsUrl: "https://aistudio.google.com/apikey",
  },
  {
    id: "openai",
    name: "OpenAI",
    shortBadge: "OpenAI",
    tagline: "Direct OpenAI GPT models.",
    requiresKey: true,
    defaultBaseUrl: "https://api.openai.com/v1",
    defaultModel: "gpt-4o-mini",
    suggestedModels: ["gpt-4o-mini", "gpt-4o", "gpt-4.1-mini", "gpt-4.1"],
    keyPlaceholder: "sk-proj-...",
    docsUrl: "https://platform.openai.com/api-keys",
  },
  {
    id: "openrouter",
    name: "OpenRouter",
    shortBadge: "OpenRouter",
    tagline: "Claude, DeepSeek, Gemini, and Llama via OpenRouter.",
    requiresKey: true,
    defaultBaseUrl: "https://openrouter.ai/api/v1",
    defaultModel: "google/gemini-2.5-flash",
    suggestedModels: [
      "google/gemini-2.5-flash",
      "anthropic/claude-3.5-haiku",
      "deepseek/deepseek-chat-v3-0324",
      "meta-llama/llama-3.3-70b-instruct",
    ],
    keyPlaceholder: "sk-or-v1-...",
    docsUrl: "https://openrouter.ai/keys",
  },
  {
    id: "ollama",
    name: "Ollama",
    shortBadge: "Ollama",
    tagline: "Local models running on your machine.",
    requiresKey: false,
    supportsCustomBaseUrl: true,
    defaultBaseUrl: "http://localhost:11434/v1",
    defaultModel: "llama3.2",
    suggestedModels: [
      "llama3.2",
      "qwen2.5-coder:7b",
      "gemma3:4b",
      "mistral",
      "deepseek-r1:8b",
    ],
    keyPlaceholder: "Optional for local Ollama",
    docsUrl: "https://ollama.com",
  },
];

export const DEFAULT_AI_PROVIDER_SETTINGS: AiProviderSettings = {
  provider: "server_default",
  apiKey: "",
  model: "gemini-3.5-flash-lite",
  baseUrl: "",
};

export function getProviderCatalogEntry(
  provider: AiProviderId
): AiProviderCatalogEntry {
  return (
    AI_PROVIDER_CATALOG.find((p) => p.id === provider) ?? AI_PROVIDER_CATALOG[0]
  );
}

export function loadAiProviderSettings(): AiProviderSettings {
  if (typeof window === "undefined") {
    return DEFAULT_AI_PROVIDER_SETTINGS;
  }
  try {
    const raw = window.localStorage.getItem(AI_PROVIDER_STORAGE_KEY);
    if (!raw) return DEFAULT_AI_PROVIDER_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AiProviderSettings>;
    const validIds: AiProviderId[] = [
      "server_default",
      "gemini",
      "openai",
      "openrouter",
      "ollama",
    ];
    const provider: AiProviderId =
      parsed.provider && validIds.includes(parsed.provider)
        ? parsed.provider
        : "server_default";
    const cat = getProviderCatalogEntry(provider);
    return {
      provider,
      apiKey: typeof parsed.apiKey === "string" ? parsed.apiKey.trim() : "",
      model:
        typeof parsed.model === "string" && parsed.model.trim()
          ? parsed.model.trim()
          : cat.defaultModel,
      baseUrl:
        typeof parsed.baseUrl === "string" && parsed.baseUrl.trim()
          ? parsed.baseUrl.trim()
          : cat.defaultBaseUrl,
    };
  } catch {
    return DEFAULT_AI_PROVIDER_SETTINGS;
  }
}

export function saveAiProviderSettings(next: AiProviderSettings): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(AI_PROVIDER_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore localStorage quota issues
  }
}

export async function invokeOllamaBrowserSidekick<TDrop>(params: {
  baseUrl: string;
  model: string;
  apiKey?: string;
  prompt: string;
  boardContext: string;
  externalAppContext?: string;
  forcedFormat?: string | null;
  history: Array<{ role: "user" | "assistant"; content: string }>;
}): Promise<{
  reply: string;
  followUpSuggestions: string[];
  canvasDrop: TDrop | null;
}> {
  const cleanBase = (params.baseUrl || "http://localhost:11434/v1").replace(
    /\/+$/,
    ""
  );
  const endpoint = cleanBase.endsWith("/chat/completions")
    ? cleanBase
    : `${cleanBase}/chat/completions`;

  const sys = `Kamu adalah 'Memo AI Sidekick' (Open-Source Visual Workspace).
Kembalikan HANYA 1 objek JSON valid tanpa markdown code fence:
{
  "reply": "Jawaban Bahasa Indonesia yang rapi dan ringkas",
  "followUpSuggestions": ["Saran 1", "Saran 2"],
  "canvasDrop": null ATAU {
    "autoInsert": true,
    "summaryTitle": "Judul Artefak",
    "kind": "stickies" | "flowchart" | "table" | "kanban" | "doc" | "slides" | "text" | "shape",
    ...
  }
}
- Jika kind="stickies": tambahkan "stickies": [{"text": "Ide..."}]
- Jika kind="flowchart": tambahkan "flowchart": {"title": "...", "nodes": [{"id":"n1","label":"...","variant":"pill"|"rounded"|"diamond"}], "edges": [{"from":"n1","to":"n2","label":"..."}]}
- Jika kind="table": tambahkan "table": {"title": "...", "columns": [{"name":"Task","kind":"text"},{"name":"Status","kind":"status"}], "rows": [["...","Todo"]]}
- Jika kind="doc": tambahkan "doc": {"title": "...", "subtitle": "...", "blocks": [{"kind":"heading"|"paragraph","text":"..."}]}${
    params.forcedFormat === "flowchart"
      ? `\nWAJIB: Pengguna sedang berada di editor Diagram. Kamu HARUS mengisi "canvasDrop" dengan "autoInsert": true dan "kind": "flowchart" beserta objek "flowchart" lengkap (minimal 5-9 nodes dan edges terhubung).`
      : ""
  }`;

  const userPayload = `[KONTEKS BOARD]\n${params.boardContext || "Board kosong."}${
    params.externalAppContext ? `\n\n[DOKUMEN PLUGIN]\n${params.externalAppContext}` : ""
  }\n\n[PERMINTAAN]\n${params.prompt}`;

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (params.apiKey?.trim()) {
    headers.Authorization = `Bearer ${params.apiKey.trim()}`;
  }

  const res = await fetch(endpoint, {
    method: "POST",
    headers,
    body: JSON.stringify({
      model: params.model || "llama3.2",
      messages: [
        { role: "system", content: sys },
        ...params.history.map((h) => ({
          role: h.role,
          content: h.content.slice(0, 2000),
        })),
        { role: "user", content: userPayload },
      ],
      temperature: 0.6,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(
      `Ollama Local (${params.model}) HTTP ${res.status}: ${errText.slice(0, 180)}`
    );
  }

  const json = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const raw = json.choices?.[0]?.message?.content?.trim() || "";
  if (!raw) {
    throw new Error("Respons dari Ollama Local kosong.");
  }

  let cleaned = raw
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  if (!cleaned.startsWith("{")) {
    const first = cleaned.indexOf("{");
    const last = cleaned.lastIndexOf("}");
    if (first !== -1 && last > first) {
      cleaned = cleaned.slice(first, last + 1);
    }
  }

  try {
    const parsed = JSON.parse(cleaned) as {
      reply?: string;
      followUpSuggestions?: string[];
      canvasDrop?: TDrop | null;
    };
    return {
      reply:
        typeof parsed.reply === "string" && parsed.reply.trim()
          ? parsed.reply.trim()
          : raw,
      followUpSuggestions: Array.isArray(parsed.followUpSuggestions)
        ? parsed.followUpSuggestions.slice(0, 3)
        : [],
      canvasDrop: parsed.canvasDrop ?? null,
    };
  } catch {
    return {
      reply: raw,
      followUpSuggestions: [],
      canvasDrop: null,
    };
  }
}
