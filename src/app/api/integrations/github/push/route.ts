import { NextResponse } from "next/server";

interface PushItemInput {
  widgetId: string;
  title: string;
  body?: string;
}

function parseRepoSlug(raw: string): string | null {
  const trimmed = raw.trim().replace(/\.git$/i, "");
  const urlMatch = trimmed.match(/github\.com\/([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)/i);
  if (urlMatch) return urlMatch[1];
  if (/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(trimmed)) return trimmed;
  return null;
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      repo?: string;
      token?: string;
      labels?: string[];
      boardTitle?: string;
      boardUrl?: string;
      items?: PushItemInput[];
    };

    const slug = parseRepoSlug(body.repo || "");
    if (!slug) {
      return NextResponse.json(
        { error: "Invalid GitHub repository. Use owner/repo format." },
        { status: 400 }
      );
    }

    const token = (body.token || "").trim();
    if (!token) {
      return NextResponse.json(
        {
          error:
            "A GitHub Personal Access Token (PAT with issues:write / repo scope) is required to create issues.",
        },
        { status: 400 }
      );
    }

    const items = Array.isArray(body.items) ? body.items.slice(0, 12) : [];
    if (items.length === 0) {
      return NextResponse.json(
        { error: "Select at least one widget to push as a GitHub Issue." },
        { status: 400 }
      );
    }

    const labels = Array.isArray(body.labels)
      ? body.labels.map((l) => l.trim()).filter(Boolean).slice(0, 5)
      : [];

    const created: Array<{
      widgetId: string;
      issueNumber: number;
      htmlUrl: string;
      title: string;
    }> = [];
    const errors: string[] = [];

    for (const item of items) {
      const cleanTitle = (item.title || "Task from Memo Board")
        .split("\n")[0]
        .trim()
        .slice(0, 140);
      const issueBody = [
        item.body?.trim() || item.title,
        "",
        "---",
        `Created from **Memo** board${body.boardTitle ? ` (*${body.boardTitle}*)` : ""}${body.boardUrl ? ` · [Open Board](${body.boardUrl})` : ""}.`,
      ].join("\n");

      const res = await fetch(`https://api.github.com/repos/${slug}/issues`, {
        method: "POST",
        headers: {
          Accept: "application/vnd.github+json",
          Authorization: `Bearer ${token}`,
          "X-GitHub-Api-Version": "2022-11-28",
          "Content-Type": "application/json",
          "User-Agent": "Memo-OpenSource-Workspace",
        },
        body: JSON.stringify({
          title: cleanTitle || "Task from Memo",
          body: issueBody,
          ...(labels.length > 0 ? { labels } : {}),
        }),
      });

      if (!res.ok) {
        const errJson = (await res.json().catch(() => ({}))) as {
          message?: string;
        };
        errors.push(
          `"${cleanTitle.slice(0, 32)}": ${errJson.message || `HTTP ${res.status}`}`
        );
        continue;
      }

      const issue = (await res.json()) as {
        number: number;
        html_url: string;
        title: string;
      };
      created.push({
        widgetId: item.widgetId,
        issueNumber: issue.number,
        htmlUrl: issue.html_url,
        title: issue.title,
      });
    }

    if (created.length === 0 && errors.length > 0) {
      return NextResponse.json(
        { error: `GitHub API error: ${errors[0]}` },
        { status: 400 }
      );
    }

    return NextResponse.json({ repo: slug, created, errors });
  } catch {
    return NextResponse.json(
      { error: "Failed to push issues to GitHub." },
      { status: 500 }
    );
  }
}
