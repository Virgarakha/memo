import type { DocBlockItem, DocWidgetData } from "@/types/memo";
import { generateUuid } from "@/lib/id";

export function serializeDocToMarkdown(
  title: string,
  docData: DocWidgetData
): string {
  const lines: string[] = [];
  if (title.trim()) {
    lines.push(`# ${title.trim()}`);
  }
  if (docData.subtitle?.trim()) {
    lines.push("", `_${docData.subtitle.trim()}_`);
  }

  for (const blk of docData.blocks) {
    lines.push("");
    switch (blk.kind) {
      case "heading":
        lines.push(`## ${blk.text}`);
        break;
      case "todo":
        lines.push(`- [${blk.checked ? "x" : " "}] ${blk.text}`);
        break;
      case "callout": {
        const tag =
          blk.calloutTone === "warn"
            ? "WARNING"
            : blk.calloutTone === "success"
              ? "TIP"
              : "NOTE";
        lines.push(`> [!${tag}]`);
        for (const l of blk.text.split("\n")) {
          lines.push(`> ${l}`);
        }
        break;
      }
      case "code":
        lines.push(
          `\`\`\`${blk.codeLanguage || ""}`,
          blk.text,
          "```"
        );
        break;
      case "quote":
        for (const l of blk.text.split("\n")) {
          lines.push(`> ${l}`);
        }
        break;
      case "divider":
        lines.push("---");
        break;
      default:
        lines.push(blk.text);
        break;
    }
  }

  return `${lines.join("\n").trim()}\n`;
}

export function parseMarkdownToDoc(markdown: string): {
  title?: string;
  subtitle?: string;
  blocks: DocBlockItem[];
} {
  const rawLines = markdown.replace(/\r\n/g, "\n").split("\n");
  const blocks: DocBlockItem[] = [];
  let title: string | undefined;
  let subtitle: string | undefined;

  let i = 0;
  while (i < rawLines.length) {
    const line = rawLines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith("```")) {
      const lang = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < rawLines.length && !rawLines[i].trim().startsWith("```")) {
        codeLines.push(rawLines[i]);
        i++;
      }
      if (i < rawLines.length) i++;
      blocks.push({
        id: generateUuid(),
        kind: "code",
        text: codeLines.join("\n"),
        codeLanguage: lang || "typescript",
      });
      continue;
    }

    // Horizontal divider
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({
        id: generateUuid(),
        kind: "divider",
        text: "",
      });
      i++;
      continue;
    }

    // Top-level H1 becomes document title if unset
    const h1 = trimmed.match(/^#\s+(.+)$/);
    if (h1 && !title && blocks.length === 0) {
      title = h1[1].trim();
      i++;
      continue;
    }

    // Headings H2-H6
    const hMatch = trimmed.match(/^#{1,6}\s+(.+)$/);
    if (hMatch) {
      blocks.push({
        id: generateUuid(),
        kind: "heading",
        text: hMatch[1].trim(),
      });
      i++;
      continue;
    }

    // Checklist items
    const todoMatch = trimmed.match(/^[-*]\s+\[([ xX])\]\s+(.+)$/);
    if (todoMatch) {
      blocks.push({
        id: generateUuid(),
        kind: "todo",
        checked: todoMatch[1].toLowerCase() === "x",
        text: todoMatch[2].trim(),
      });
      i++;
      continue;
    }

    // Blockquote / GitHub-style Callout
    if (trimmed.startsWith(">")) {
      const quoteLines: string[] = [];
      while (i < rawLines.length && rawLines[i].trim().startsWith(">")) {
        quoteLines.push(rawLines[i].trim().replace(/^>\s?/, ""));
        i++;
      }
      const first = quoteLines[0] || "";
      const alertMatch = first.match(/^\[!(NOTE|TIP|WARNING|IMPORTANT|CAUTION)\]$/i);
      if (alertMatch) {
        const tag = alertMatch[1].toUpperCase();
        const tone =
          tag === "WARNING" || tag === "CAUTION"
            ? "warn"
            : tag === "TIP"
              ? "success"
              : "info";
        blocks.push({
          id: generateUuid(),
          kind: "callout",
          calloutTone: tone,
          text: quoteLines.slice(1).join("\n").trim() || "Key note",
        });
      } else {
        blocks.push({
          id: generateUuid(),
          kind: "quote",
          text: quoteLines.join("\n").trim(),
        });
      }
      continue;
    }

    // Italic subtitle right under title
    if (
      title &&
      !subtitle &&
      blocks.length === 0 &&
      /^_[^_]+_$/.test(trimmed)
    ) {
      subtitle = trimmed.slice(1, -1).trim();
      i++;
      continue;
    }

    // Regular paragraph (merge consecutive plain lines)
    const paraLines: string[] = [trimmed.replace(/^[-*]\s+/, "• ")];
    i++;
    while (
      i < rawLines.length &&
      rawLines[i].trim() !== "" &&
      !rawLines[i].trim().startsWith("#") &&
      !rawLines[i].trim().startsWith(">") &&
      !rawLines[i].trim().startsWith("```") &&
      !/^[-*]\s+\[[ xX]\]/.test(rawLines[i].trim()) &&
      !/^(-{3,}|\*{3,}|_{3,})$/.test(rawLines[i].trim())
    ) {
      paraLines.push(rawLines[i].trim().replace(/^[-*]\s+/, "• "));
      i++;
    }
    blocks.push({
      id: generateUuid(),
      kind: "paragraph",
      text: paraLines.join("\n"),
    });
  }

  return { title, subtitle, blocks };
}
