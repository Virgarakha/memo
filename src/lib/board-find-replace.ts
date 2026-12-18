import { serializeDiagramToMermaid } from "@/lib/diagram-engine";
import type { CanvasWidget } from "@/types/memo";

export interface WidgetSearchMatch {
  widgetId: string;
  widgetType: CanvasWidget["type"];
  occurrences: number;
  preview: string;
}

function escapeRegExp(raw: string): string {
  return raw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildSearchRegex(query: string, caseSensitive: boolean): RegExp | null {
  if (!query) return null;
  return new RegExp(escapeRegExp(query), caseSensitive ? "g" : "gi");
}

function countOccurrences(text: string | undefined, regex: RegExp): number {
  if (!text) return 0;
  regex.lastIndex = 0;
  const matches = text.match(regex);
  return matches ? matches.length : 0;
}

export function findMatchesAcrossBoard(
  widgets: CanvasWidget[],
  query: string,
  caseSensitive: boolean
): {
  matches: WidgetSearchMatch[];
  totalOccurrences: number;
} {
  const regex = buildSearchRegex(query, caseSensitive);
  if (!regex) return { matches: [], totalOccurrences: 0 };

  const matches: WidgetSearchMatch[] = [];
  let totalOccurrences = 0;

  for (const w of widgets) {
    if (w.style.hidden) continue;
    let count = countOccurrences(w.content, regex);
    let previewSource = w.content || "";

    if (w.style.codeData?.code) {
      const c = countOccurrences(w.style.codeData.code, regex);
      if (c > 0 && !previewSource) previewSource = w.style.codeData.code;
      count += c;
    }

    if (w.style.tableData) {
      for (const col of w.style.tableData.columns) {
        count += countOccurrences(col.name, regex);
      }
      for (const row of w.style.tableData.rows) {
        for (const val of Object.values(row)) {
          const c = countOccurrences(val, regex);
          if (c > 0 && !previewSource) previewSource = val;
          count += c;
        }
      }
    }

    if (w.style.kanbanData) {
      for (const col of w.style.kanbanData.columns) {
        count += countOccurrences(col.title, regex);
        for (const card of col.cards) {
          count += countOccurrences(card.text, regex);
          count += countOccurrences(card.tag, regex);
          if (!previewSource && card.text) previewSource = card.text;
        }
      }
    }

    if (w.style.docData) {
      count += countOccurrences(w.style.docData.subtitle, regex);
      for (const blk of w.style.docData.blocks) {
        const c = countOccurrences(blk.text, regex);
        if (c > 0 && !previewSource) previewSource = blk.text;
        count += c;
      }
    }

    if (w.style.diagramData) {
      for (const nd of w.style.diagramData.nodes) {
        const c = countOccurrences(nd.text, regex);
        if (c > 0 && !previewSource) previewSource = nd.text;
        count += c;
      }
      for (const ed of w.style.diagramData.edges) {
        count += countOccurrences(ed.label, regex);
      }
    }

    if (w.style.matrixData) {
      for (const q of w.style.matrixData.quadrants) {
        count += countOccurrences(q.title, regex);
        for (const it of q.items) {
          count += countOccurrences(it, regex);
        }
      }
    }

    if (w.style.journeyData) {
      for (const st of w.style.journeyData.stages) {
        count += countOccurrences(st, regex);
      }
      for (const r of w.style.journeyData.rows) {
        count += countOccurrences(r.label, regex);
        for (const cell of r.cells) {
          count += countOccurrences(cell, regex);
        }
      }
    }

    if (w.style.prototypeData) {
      count += countOccurrences(w.style.prototypeData.appName, regex);
      for (const sc of w.style.prototypeData.screens) {
        count += countOccurrences(sc.title, regex);
        count += countOccurrences(sc.hero, regex);
        count += countOccurrences(sc.cta, regex);
        for (const it of sc.items) {
          count += countOccurrences(it, regex);
        }
      }
    }

    if (count > 0) {
      totalOccurrences += count;
      matches.push({
        widgetId: w.id,
        widgetType: w.type,
        occurrences: count,
        preview: previewSource.replace(/\s+/g, " ").trim().slice(0, 56) || w.type,
      });
    }
  }

  return { matches, totalOccurrences };
}

export function replaceTextInWidget(
  widget: CanvasWidget,
  query: string,
  replacement: string,
  caseSensitive: boolean
): { updated: CanvasWidget; changed: boolean } {
  if (widget.is_locked) return { updated: widget, changed: false };
  const regex = buildSearchRegex(query, caseSensitive);
  if (!regex) return { updated: widget, changed: false };

  let changed = false;
  const rep = (str: string): string => {
    regex.lastIndex = 0;
    if (!regex.test(str)) return str;
    changed = true;
    regex.lastIndex = 0;
    return str.replace(regex, () => replacement);
  };

  const nextContent = rep(widget.content);
  const nextStyle = { ...widget.style };

  if (nextStyle.codeData) {
    nextStyle.codeData = {
      ...nextStyle.codeData,
      code: rep(nextStyle.codeData.code),
    };
  }

  if (nextStyle.tableData) {
    nextStyle.tableData = {
      columns: nextStyle.tableData.columns.map((c) => ({
        ...c,
        name: rep(c.name),
      })),
      rows: nextStyle.tableData.rows.map((row) => {
        const nextRow: Record<string, string> = {};
        for (const [k, v] of Object.entries(row)) {
          nextRow[k] = rep(v);
        }
        return nextRow;
      }),
    };
  }

  if (nextStyle.kanbanData) {
    nextStyle.kanbanData = {
      columns: nextStyle.kanbanData.columns.map((col) => ({
        ...col,
        title: rep(col.title),
        cards: col.cards.map((card) => ({
          ...card,
          text: rep(card.text),
          tag: rep(card.tag),
        })),
      })),
    };
  }

  if (nextStyle.docData) {
    nextStyle.docData = {
      subtitle: rep(nextStyle.docData.subtitle),
      blocks: nextStyle.docData.blocks.map((b) => ({
        ...b,
        text: rep(b.text),
      })),
    };
  }

  if (nextStyle.diagramData) {
    const nextNodes = nextStyle.diagramData.nodes.map((n) => ({
      ...n,
      text: rep(n.text),
    }));
    const nextEdges = nextStyle.diagramData.edges.map((e) => ({
      ...e,
      ...(typeof e.label === "string" ? { label: rep(e.label) } : {}),
    }));
    const nextDiagram = {
      ...nextStyle.diagramData,
      nodes: nextNodes,
      edges: nextEdges,
    };
    if (changed) {
      nextDiagram.mermaidCode = serializeDiagramToMermaid(
        nextDiagram.nodes,
        nextDiagram.edges,
        nextDiagram.direction ?? "TD"
      );
    }
    nextStyle.diagramData = nextDiagram;
  }

  if (nextStyle.matrixData) {
    nextStyle.matrixData = {
      ...nextStyle.matrixData,
      quadrants: nextStyle.matrixData.quadrants.map((q) => ({
        ...q,
        title: rep(q.title),
        items: q.items.map((it) => rep(it)),
      })),
    };
  }

  if (nextStyle.journeyData) {
    nextStyle.journeyData = {
      stages: nextStyle.journeyData.stages.map((s) => rep(s)),
      rows: nextStyle.journeyData.rows.map((r) => ({
        label: rep(r.label),
        cells: r.cells.map((c) => rep(c)),
      })),
    };
  }

  if (nextStyle.prototypeData) {
    nextStyle.prototypeData = {
      ...nextStyle.prototypeData,
      appName: rep(nextStyle.prototypeData.appName),
      screens: nextStyle.prototypeData.screens.map((sc) => ({
        title: rep(sc.title),
        hero: rep(sc.hero),
        cta: rep(sc.cta),
        items: sc.items.map((it) => rep(it)),
      })),
    };
  }

  if (!changed) return { updated: widget, changed: false };
  return {
    updated: {
      ...widget,
      content: nextContent,
      style: nextStyle,
    },
    changed: true,
  };
}
