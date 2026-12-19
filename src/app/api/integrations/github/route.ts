import { NextResponse, type NextRequest } from "next/server";
import type { DriveSyncedFile } from "@/lib/app-connectors";

export interface NormalizedGitHubItem {
  id: number;
  number: number;
  title: string;
  state: "open" | "closed";
  isPr: boolean;
  author: string;
  assignee: string;
  labels: string[];
  htmlUrl: string;
  updatedAt: string;
}

export function parseGitHubRepoSlug(input: string): {
  owner: string;
  repo: string;
} | null {
  const trimmed = input.trim().replace(/\.git$/i, "");
  const urlMatch = trimmed.match(
    /github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)/i
  );
  if (urlMatch?.[1] && urlMatch?.[2]) {
    return { owner: urlMatch[1], repo: urlMatch[2] };
  }
  const slugMatch = trimmed.match(/^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/);
  if (slugMatch?.[1] && slugMatch?.[2]) {
    return { owner: slugMatch[1], repo: slugMatch[2] };
  }
  return null;
}

interface RawGitHubIssue {
  id: number;
  number: number;
  title: string;
  state: string;
  pull_request?: Record<string, unknown>;
  user?: { login?: string } | null;
  assignee?: { login?: string } | null;
  labels?: Array<{ name?: string } | string>;
  html_url?: string;
  updated_at?: string;
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      repo?: string;
      token?: string;
      limit?: number;
    };

    const parsed = parseGitHubRepoSlug(body.repo || "");
    if (!parsed) {
      return NextResponse.json(
        {
          error:
            "Enter a valid GitHub repository (e.g. vercel/next.js or https://github.com/owner/repo).",
        },
        { status: 400 }
      );
    }

    const perPage = Math.min(40, Math.max(5, Number(body.limit) || 24));
    const slug = `${parsed.owner}/${parsed.repo}`;
    const headers: Record<string, string> = {
      Accept: "application/vnd.github+json",
      "User-Agent": "Memo-Canvas-Workspace/1.0",
    };
    if (body.token && body.token.trim()) {
      headers.Authorization = `Bearer ${body.token.trim()}`;
    }

    const apiUrl = `https://api.github.com/repos/${encodeURIComponent(
      parsed.owner
    )}/${encodeURIComponent(parsed.repo)}/issues?state=all&sort=updated&per_page=${perPage}`;

    const res = await fetch(apiUrl, {
      headers,
      cache: "no-store",
    });

    if (!res.ok) {
      const errJson = (await res.json().catch(() => ({}))) as {
        message?: string;
      };
      return NextResponse.json(
        {
          error:
            res.status === 404
              ? `Repository "${slug}" not found (if private, provide a GitHub token).`
              : errJson.message || `GitHub API error (${res.status}).`,
        },
        { status: res.status }
      );
    }

    const rawList = (await res.json()) as RawGitHubIssue[];
    const items: NormalizedGitHubItem[] = (
      Array.isArray(rawList) ? rawList : []
    ).map((it) => ({
      id: it.id,
      number: it.number,
      title: it.title || `Issue #${it.number}`,
      state: it.state === "closed" ? "closed" : "open",
      isPr: Boolean(it.pull_request),
      author: it.user?.login || "contributor",
      assignee: it.assignee?.login || it.user?.login || "Unassigned",
      labels: (it.labels ?? [])
        .map((lb) => (typeof lb === "string" ? lb : lb.name || ""))
        .filter(Boolean)
        .slice(0, 3),
      htmlUrl: it.html_url || `https://github.com/${slug}/issues/${it.number}`,
      updatedAt: it.updated_at || new Date().toISOString(),
    }));

    const summaryLines = items.map(
      (it) =>
        `- #${it.number} [${it.isPr ? "PR" : "Issue"} · ${it.state.toUpperCase()}] ${it.title} (@${it.assignee})${
          it.labels.length ? ` [${it.labels.join(", ")}]` : ""
        }`
    );

    const syncedFile: DriveSyncedFile = {
      id: `gh-${parsed.owner}-${parsed.repo}`.toLowerCase(),
      name: `${slug} (${items.length} issues & PRs)`,
      mimeType: "note",
      updatedAt: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
      url: `https://github.com/${slug}`,
      source: "shared_link",
      content: `GitHub Repository: ${slug}\nTotal synced items: ${items.length}\n\n${
        summaryLines.length > 0
          ? summaryLines.join("\n")
          : "No issues or pull requests found in this repository."
      }`,
    };

    return NextResponse.json({
      repo: slug,
      items,
      file: syncedFile,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to sync GitHub repo.",
      },
      { status: 500 }
    );
  }
}
