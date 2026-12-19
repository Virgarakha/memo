import { type NextRequest } from "next/server";
import {
  parseGoogleDriveUrl,
  type DriveSyncedFile,
} from "@/lib/app-connectors";

interface GDriveRequestBody {
  action?: "fetch_url" | "list_oauth";
  url?: string;
  accessToken?: string;
  query?: string;
}

const MAX_CONTENT_CHARS = 28_000;

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

async function tryResolveGoogleDocTitle(
  kind: "gdoc" | "gsheet" | "gslide" | "gdrive",
  id: string
): Promise<string | null> {
  const pageUrl =
    kind === "gdoc"
      ? `https://docs.google.com/document/d/${id}/edit`
      : kind === "gsheet"
        ? `https://docs.google.com/spreadsheets/d/${id}/edit`
        : kind === "gslide"
          ? `https://docs.google.com/presentation/d/${id}/edit`
          : `https://drive.google.com/file/d/${id}/view`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const res = await fetch(pageUrl, {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; MemoDriveConnector/1.0)",
      },
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const html = (await res.text()).slice(0, 24_000);
    const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    if (!titleMatch?.[1]) return null;
    const rawTitle = decodeHtmlEntities(titleMatch[1])
      .replace(/\s*-\s*Google\s+(Docs|Dokumen|Sheets|Spreadsheet|Slides|Slide|Drive)\s*$/i, "")
      .trim();
    if (
      !rawTitle ||
      /sign\s*in|masuk\s*-\s*akun\s*google/i.test(rawTitle)
    ) {
      return null;
    }
    return rawTitle;
  } catch {
    return null;
  }
}

async function handleFetchSharedUrl(rawUrl: string): Promise<Response> {
  const parsed = parseGoogleDriveUrl(rawUrl);
  if (!parsed) {
    return Response.json(
      {
        error:
          "URL tidak dikenali sebagai link Google Docs, Sheets, Slides, atau Google Drive.",
      },
      { status: 400 }
    );
  }

  const { id, kind } = parsed;
  const exportUrl =
    kind === "gdoc"
      ? `https://docs.google.com/document/d/${id}/export?format=txt`
      : kind === "gsheet"
        ? `https://docs.google.com/spreadsheets/d/${id}/export?format=csv`
        : kind === "gslide"
          ? `https://docs.google.com/presentation/d/${id}/export/txt`
          : `https://drive.google.com/uc?export=download&id=${id}`;

  try {
    const res = await fetch(exportUrl, {
      method: "GET",
      redirect: "follow",
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; MemoDriveConnector/1.0)",
      },
    });

    const finalUrl = res.url || "";
    if (
      finalUrl.includes("accounts.google.com") ||
      res.status === 401 ||
      res.status === 403
    ) {
      return Response.json(
        {
          error:
            "File Google Drive ini masih bersifat Privat. Ubah akses berbagi di Google Drive menjadi 'Siapa saja yang memiliki link (Pelihat)' atau gunakan OAuth Access Token.",
        },
        { status: 403 }
      );
    }

    if (!res.ok) {
      return Response.json(
        {
          error: `Failed to download file from Google Drive (HTTP ${res.status}). Make sure the link is valid and publicly accessible.`,
        },
        { status: res.status }
      );
    }

    const contentType = (res.headers.get("content-type") || "").toLowerCase();
    const rawBody = await res.text();

    if (
      contentType.includes("text/html") &&
      /accounts\.google\.com|ServiceLogin/i.test(rawBody.slice(0, 6000))
    ) {
      return Response.json(
        {
          error:
            "Dokumen meminta login Google. Pastikan izin berbagi disetel ke 'Anyone with the link / Siapa saja yang memiliki link'.",
        },
        { status: 403 }
      );
    }

    const cleanedText = rawBody
      .replace(/^\uFEFF/, "")
      .trim()
      .slice(0, MAX_CONTENT_CHARS);

    if (!cleanedText) {
      return Response.json(
        { error: "Dokumen berhasil diakses namun isinya kosong." },
        { status: 422 }
      );
    }

    const resolvedTitle = await tryResolveGoogleDocTitle(kind, id);
    const ext =
      kind === "gdoc"
        ? ".gdoc"
        : kind === "gsheet"
          ? ".gsheet"
          : kind === "gslide"
            ? ".gslide"
            : "";
    const fallbackLabel =
      kind === "gdoc"
        ? `Google Doc (${id.slice(0, 6)}).gdoc`
        : kind === "gsheet"
          ? `Google Sheet (${id.slice(0, 6)}).gsheet`
          : kind === "gslide"
            ? `Google Slides (${id.slice(0, 6)}).gslide`
            : `Drive File (${id.slice(0, 6)})`;

    const fileName = resolvedTitle
      ? resolvedTitle.endsWith(ext)
        ? resolvedTitle
        : `${resolvedTitle}${ext}`
      : fallbackLabel;

    const syncedFile: DriveSyncedFile = {
      id: `gdrive-link-${id}`,
      name: fileName,
      mimeType:
        kind === "gsheet"
          ? "gsheet"
          : kind === "gslide"
            ? "gslide"
            : kind === "gdoc"
              ? "gdoc"
              : "note",
      updatedAt: "Baru saja disinkronkan",
      url: rawUrl.trim(),
      content: cleanedText,
      source: "shared_link",
    };

    return Response.json({ file: syncedFile });
  } catch (err) {
    return Response.json(
      {
        error:
          err instanceof Error
            ? `Failed to reach Google Drive: ${err.message}`
            : "Failed to reach Google Drive.",
      },
      { status: 502 }
    );
  }
}

interface GoogleDriveApiFileItem {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  webViewLink?: string;
}

async function exportDriveApiFileText(
  file: GoogleDriveApiFileItem,
  accessToken: string
): Promise<string | null> {
  const authHeader = { Authorization: `Bearer ${accessToken}` };
  try {
    let url: string | null = null;
    if (file.mimeType === "application/vnd.google-apps.document") {
      url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}/export?mimeType=text/plain`;
    } else if (file.mimeType === "application/vnd.google-apps.spreadsheet") {
      url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}/export?mimeType=text/csv`;
    } else if (file.mimeType === "application/vnd.google-apps.presentation") {
      url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}/export?mimeType=text/plain`;
    } else if (
      file.mimeType.startsWith("text/") ||
      file.mimeType === "application/json"
    ) {
      url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}?alt=media`;
    }

    if (!url) return null;
    const res = await fetch(url, { headers: authHeader });
    if (!res.ok) return null;
    const text = (await res.text()).replace(/^\uFEFF/, "").trim();
    return text ? text.slice(0, MAX_CONTENT_CHARS) : null;
  } catch {
    return null;
  }
}

async function handleListOAuthFiles(
  accessToken: string,
  query?: string
): Promise<Response> {
  const cleanToken = accessToken.trim();
  if (!cleanToken) {
    return Response.json(
      { error: "OAuth Access Token Google Drive tidak boleh kosong." },
      { status: 400 }
    );
  }

  const authHeader = { Authorization: `Bearer ${cleanToken}` };

  try {
    const qParts = [
      "trashed = false",
      "(mimeType = 'application/vnd.google-apps.document' or mimeType = 'application/vnd.google-apps.spreadsheet' or mimeType = 'application/vnd.google-apps.presentation' or mimeType contains 'text/')",
    ];
    if (query?.trim()) {
      const escaped = query.trim().replace(/'/g, "\\'");
      qParts.push(`name contains '${escaped}'`);
    }

    const listUrl = new URL("https://www.googleapis.com/drive/v3/files");
    listUrl.searchParams.set("pageSize", "8");
    listUrl.searchParams.set("orderBy", "modifiedTime desc");
    listUrl.searchParams.set(
      "fields",
      "files(id,name,mimeType,modifiedTime,webViewLink)"
    );
    listUrl.searchParams.set("q", qParts.join(" and "));

    const [listRes, aboutRes] = await Promise.all([
      fetch(listUrl.toString(), { headers: authHeader }),
      fetch(
        "https://www.googleapis.com/drive/v3/about?fields=user(emailAddress,displayName)",
        { headers: authHeader }
      ).catch(() => null),
    ]);

    if (!listRes.ok) {
      return Response.json(
        {
          error:
            listRes.status === 401
              ? "Token OAuth Google Drive tidak valid atau sudah kedaluwarsa. Pastikan scope 'drive.readonly' aktif."
              : `Google Drive API mengembalikan status ${listRes.status}.`,
        },
        { status: listRes.status }
      );
    }

    const listData = (await listRes.json()) as {
      files?: GoogleDriveApiFileItem[];
    };
    let accountEmail: string | undefined;
    if (aboutRes && aboutRes.ok) {
      const aboutJson = (await aboutRes.json()) as {
        user?: { emailAddress?: string };
      };
      accountEmail = aboutJson.user?.emailAddress;
    }

    const rawFiles = listData.files ?? [];
    const exported = await Promise.all(
      rawFiles.map(async (f): Promise<DriveSyncedFile> => {
        const text = await exportDriveApiFileText(f, cleanToken);
        const mappedType: DriveSyncedFile["mimeType"] =
          f.mimeType === "application/vnd.google-apps.spreadsheet"
            ? "gsheet"
            : f.mimeType === "application/vnd.google-apps.presentation"
              ? "gslide"
              : f.mimeType === "application/vnd.google-apps.document"
                ? "gdoc"
                : "note";

        return {
          id: `gdrive-api-${f.id}`,
          name: f.name,
          mimeType: mappedType,
          updatedAt: f.modifiedTime
            ? new Date(f.modifiedTime).toLocaleDateString("id-ID", {
                day: "numeric",
                month: "short",
                year: "numeric",
              })
            : "Tersinkronisasi",
          url: f.webViewLink,
          content:
            text ||
            `[File Google Drive: ${f.name} (${f.mimeType}) — buka di ${f.webViewLink || "Google Drive"}]`,
          source: "google_api",
        };
      })
    );

    return Response.json({
      accountEmail,
      files: exported,
    });
  } catch (err) {
    return Response.json(
      {
        error:
          err instanceof Error
            ? `Kesalahan jaringan ke Google Drive API: ${err.message}`
            : "Kesalahan jaringan ke Google Drive API.",
      },
      { status: 502 }
    );
  }
}

export async function POST(request: NextRequest) {
  let body: GDriveRequestBody;
  try {
    body = (await request.json()) as GDriveRequestBody;
  } catch {
    return Response.json({ error: "Payload JSON tidak valid." }, { status: 400 });
  }

  if (body.action === "fetch_url") {
    if (!body.url?.trim()) {
      return Response.json(
        { error: "Masukkan URL Google Docs / Sheets / Slides terlebih dahulu." },
        { status: 400 }
      );
    }
    return handleFetchSharedUrl(body.url);
  }

  if (body.action === "list_oauth") {
    return handleListOAuthFiles(body.accessToken ?? "", body.query);
  }

  return Response.json(
    { error: "Action tidak dikenali. Gunakan 'fetch_url' atau 'list_oauth'." },
    { status: 400 }
  );
}
