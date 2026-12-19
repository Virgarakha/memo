import { NextResponse, type NextRequest } from "next/server";

const BLOCKED_HOSTS = new Set([
  "localhost",
  "127.0.0.1",
  "0.0.0.0",
  "::1",
  "metadata.google.internal",
  "169.254.169.254",
]);

function isPrivateOrBlockedHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (BLOCKED_HOSTS.has(lower)) return true;
  if (lower.endsWith(".local") || lower.endsWith(".internal")) return true;
  if (/^10\./.test(lower) || /^192\.168\./.test(lower)) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(lower)) return true;
  if (/^127\./.test(lower) || /^169\.254\./.test(lower)) return true;
  return false;
}

function extractByDotPath(obj: unknown, path: string): unknown {
  if (!path.trim()) return obj;
  const segments = path
    .trim()
    .split(".")
    .map((s) => s.trim())
    .filter(Boolean);
  let cur: unknown = obj;
  for (const seg of segments) {
    if (cur == null) return undefined;
    if (seg === "length" && (Array.isArray(cur) || typeof cur === "string")) {
      cur = cur.length;
      continue;
    }
    if (Array.isArray(cur)) {
      const idx = Number(seg);
      if (!Number.isInteger(idx) || idx < 0 || idx >= cur.length) {
        return undefined;
      }
      cur = cur[idx];
    } else if (typeof cur === "object") {
      cur = (cur as Record<string, unknown>)[seg];
    } else {
      return undefined;
    }
  }
  return cur;
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      url?: string;
      jsonPath?: string;
    };
    const rawUrl = String(body.url ?? "").trim();
    const jsonPath = String(body.jsonPath ?? "").trim();

    if (!rawUrl) {
      return NextResponse.json({ error: "Missing URL" }, { status: 400 });
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(rawUrl);
    } catch {
      return NextResponse.json({ error: "Invalid URL format" }, { status: 400 });
    }

    if (parsedUrl.protocol !== "https:") {
      return NextResponse.json(
        { error: "Only public HTTPS URLs are permitted" },
        { status: 400 }
      );
    }

    if (isPrivateOrBlockedHostname(parsedUrl.hostname)) {
      return NextResponse.json(
        { error: "Private or local network hosts are blocked" },
        { status: 403 }
      );
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6500);

    const res = await fetch(parsedUrl.toString(), {
      method: "GET",
      headers: {
        Accept: "application/json, text/plain, */*",
        "User-Agent": "Memo-KPI-Card/1.0",
      },
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!res.ok) {
      return NextResponse.json(
        { error: `Upstream responded with HTTP ${res.status}` },
        { status: 502 }
      );
    }

    const contentType = res.headers.get("content-type") ?? "";
    const text = (await res.text()).slice(0, 250_000);

    if (contentType.includes("json") || text.trim().startsWith("{") || text.trim().startsWith("[")) {
      const json = JSON.parse(text) as unknown;
      const extracted = extractByDotPath(json, jsonPath);
      const value =
        typeof extracted === "number"
          ? Number.isInteger(extracted)
            ? extracted.toLocaleString("en-US")
            : extracted.toFixed(2)
          : typeof extracted === "string" || typeof extracted === "boolean"
            ? String(extracted)
            : Array.isArray(extracted)
              ? String(extracted.length)
              : "N/A";

      const numericValue =
        typeof extracted === "number"
          ? extracted
          : Number(String(extracted ?? "").replace(/[^0-9.-]/g, ""));

      return NextResponse.json({
        ok: true,
        kind: "json",
        value,
        numericValue: Number.isFinite(numericValue) ? numericValue : null,
        fetchedAt: new Date().toISOString(),
      });
    }

    return NextResponse.json({
      ok: true,
      kind: "text",
      text,
      fetchedAt: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error && err.name === "AbortError"
            ? "Request timed out"
            : "Failed to fetch external data source",
      },
      { status: 500 }
    );
  }
}
