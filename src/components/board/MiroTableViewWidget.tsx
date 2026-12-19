"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { downloadCsvContent, serializeWidgetToCsv } from "@/lib/csv-board";
import { evaluateTableCell } from "@/lib/table-formulas";
import { generateUuid } from "@/lib/id";
import type {
  CanvasWidget,
  TableColumnDef,
  TableWidgetData,
  WidgetStyle,
} from "@/types/memo";
import {
  ArrowUpDown,
  BarChart3,
  Check,
  Copy,
  Filter,
  GripVertical,
  List,
  Lock,
  Maximize2,
  Minimize2,
  MoreVertical,
  Plus,
  RefreshCw,
  Rows3,
  Search,
  Share,
  SlidersHorizontal,
  Table2,
  Trash2,
  X,
} from "lucide-react";

interface MiroTableViewWidgetProps {
  widget: CanvasWidget;
  editable: boolean;
  isSelected: boolean;
  peerSelectionColor?: string;
  onPointerDownHeader: (e: React.PointerEvent, widget: CanvasWidget) => void;
  onUpdateWidget: (
    widgetId: string,
    patch: {
      content?: string;
      style?: WidgetStyle;
      width?: number;
      height?: number;
    }
  ) => void;
  onCreateLinkedChart?: (tableWidget: CanvasWidget) => void;
  renderResizeHandle: () => React.ReactNode;
  renderAnchors: () => React.ReactNode;
}

const STATUS_OPTIONS = ["Todo", "In Progress", "Blocked", "Done"] as const;
const PRIORITY_OPTIONS = ["Low", "Medium", "High"] as const;

function statusPillClass(val: string): string {
  switch (val) {
    case "Done":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "In Progress":
      return "bg-blue-50 text-blue-700 border-blue-200";
    case "Blocked":
      return "bg-rose-50 text-rose-700 border-rose-200";
    default:
      return "bg-slate-100 text-slate-700 border-slate-200";
  }
}

function priorityPillClass(val: string): string {
  switch (val) {
    case "High":
      return "bg-rose-50 text-rose-700 border-rose-200";
    case "Medium":
      return "bg-amber-50 text-amber-800 border-amber-200";
    default:
      return "bg-slate-100 text-slate-600 border-slate-200";
  }
}

function stopCanvas(e: React.SyntheticEvent) {
  e.stopPropagation();
}

export default function MiroTableViewWidget({
  widget,
  editable,
  isSelected,
  peerSelectionColor,
  onPointerDownHeader,
  onUpdateWidget,
  onCreateLinkedChart,
  renderResizeHandle,
  renderAnchors,
}: MiroTableViewWidgetProps) {
  const data: TableWidgetData = useMemo(
    () =>
      widget.style.tableData ?? {
        columns: [
          { id: "c1", name: "Title", kind: "text" },
          { id: "c2", name: "Text", kind: "text" },
          { id: "c3", name: "Text", kind: "text" },
        ],
        rows: Array.from({ length: 5 }, (_, idx) => ({
          id: `r${idx + 1}`,
          c1: "",
          c2: "",
          c3: "",
        })),
      },
    [widget.style.tableData]
  );

  const [activeCell, setActiveCell] = useState<{
    rowId: string;
    colId: string;
  } | null>(null);
  const [hoveredRowId, setHoveredRowId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState(false);
  const [editingColId, setEditingColId] = useState<string | null>(null);
  const [activePopover, setActivePopover] = useState<
    "pill_more" | "filter" | "sort" | "fields" | null
  >(null);
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterColId, setFilterColId] = useState<string>("");
  const [filterValue, setFilterValue] = useState<string>("");
  const [sortConfig, setSortConfig] = useState<{
    colId: string;
    dir: "asc" | "desc";
  } | null>(null);
  const [showRowNumbers, setShowRowNumbers] = useState(true);
  const [compactRows, setCompactRows] = useState(false);
  const [hiddenColIds, setHiddenColIds] = useState<string[]>([]);
  const [expandedModal, setExpandedModal] = useState(false);
  const [draggingRowId, setDraggingRowId] = useState<string | null>(null);

  const activeInputRef = useRef<HTMLInputElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!activeCell) return;
    const id = window.requestAnimationFrame(() => {
      activeInputRef.current?.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(id);
  }, [activeCell]);

  useEffect(() => {
    if (!showSearch) return;
    const id = window.requestAnimationFrame(() => {
      searchInputRef.current?.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(id);
  }, [showSearch]);

  const visibleColumns = useMemo(() => {
    const filtered = data.columns.filter((c) => !hiddenColIds.includes(c.id));
    return filtered.length > 0 ? filtered : data.columns.slice(0, 1);
  }, [data.columns, hiddenColIds]);

  const displayedRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const fVal = filterValue.trim().toLowerCase();
    const activeFilterCol = filterColId || data.columns[0]?.id || "";

    let list = data.rows.map((row, originalIndex) => ({
      row,
      originalIndex,
    }));

    if (q) {
      list = list.filter(({ row }) =>
        data.columns.some((c) =>
          String(row[c.id] ?? "")
            .toLowerCase()
            .includes(q)
        )
      );
    }

    if (fVal && activeFilterCol) {
      list = list.filter(({ row }) =>
        String(row[activeFilterCol] ?? "")
          .toLowerCase()
          .includes(fVal)
      );
    }

    if (sortConfig) {
      const { colId, dir } = sortConfig;
      list = [...list].sort((a, b) => {
        const av = String(a.row[colId] ?? "").toLowerCase();
        const bv = String(b.row[colId] ?? "").toLowerCase();
        if (!av && bv) return 1;
        if (av && !bv) return -1;
        return dir === "asc" ? av.localeCompare(bv) : bv.localeCompare(av);
      });
    }

    return list;
  }, [
    data.columns,
    data.rows,
    filterColId,
    filterValue,
    searchQuery,
    sortConfig,
  ]);

  function patchTableData(
    nextTableData: TableWidgetData,
    sizePatch?: { width?: number; height?: number }
  ) {
    onUpdateWidget(widget.id, {
      ...sizePatch,
      style: {
        ...widget.style,
        tableData: nextTableData,
      },
    });
  }

  function insertRowAfter(afterOriginalIndex: number, autoFocusFirstCol = true) {
    if (!editable) return;
    const newRowId = generateUuid();
    const emptyRow: Record<string, string> = { id: newRowId };
    data.columns.forEach((c) => {
      emptyRow[c.id] = "";
    });
    const nextRows = [...data.rows];
    nextRows.splice(afterOriginalIndex + 1, 0, emptyRow);
    const minNeededHeight = 132 + nextRows.length * (compactRows ? 46 : 58);
    patchTableData(
      { ...data, rows: nextRows },
      { height: Math.max(widget.height, minNeededHeight) }
    );
    if (autoFocusFirstCol && visibleColumns[0]) {
      setActiveCell({ rowId: newRowId, colId: visibleColumns[0].id });
    }
  }

  function duplicateRowAt(originalIndex: number) {
    if (!editable) return;
    const source = data.rows[originalIndex];
    if (!source) return;
    const cloneId = generateUuid();
    const cloned: Record<string, string> = { ...source, id: cloneId };
    const nextRows = [...data.rows];
    nextRows.splice(originalIndex + 1, 0, cloned);
    const minNeededHeight = 132 + nextRows.length * (compactRows ? 46 : 58);
    patchTableData(
      { ...data, rows: nextRows },
      { height: Math.max(widget.height, minNeededHeight) }
    );
  }

  function deleteRowAt(originalIndex: number) {
    if (!editable) return;
    if (data.rows.length <= 1) {
      const cleared: Record<string, string> = {
        id: data.rows[0]?.id || generateUuid(),
      };
      data.columns.forEach((c) => {
        cleared[c.id] = "";
      });
      patchTableData({ ...data, rows: [cleared] });
      return;
    }
    const nextRows = data.rows.filter((_, idx) => idx !== originalIndex);
    patchTableData({ ...data, rows: nextRows });
  }

  function reorderRows(fromRowId: string, toRowId: string) {
    if (!editable || fromRowId === toRowId) return;
    const fromIdx = data.rows.findIndex((r) => r.id === fromRowId);
    const toIdx = data.rows.findIndex((r) => r.id === toRowId);
    if (fromIdx < 0 || toIdx < 0) return;
    const nextRows = [...data.rows];
    const [moved] = nextRows.splice(fromIdx, 1);
    nextRows.splice(toIdx, 0, moved);
    patchTableData({ ...data, rows: nextRows });
  }

  function addColumn(kind: TableColumnDef["kind"] = "text") {
    if (!editable) return;
    const colId = `c_${generateUuid().slice(0, 6)}`;
    const defaultName =
      kind === "status"
        ? "Status"
        : kind === "priority"
          ? "Priority"
          : kind === "owner"
            ? "Owner"
            : "Text";
    const nextCols: TableColumnDef[] = [
      ...data.columns,
      { id: colId, name: defaultName, kind },
    ];
    const nextRows = data.rows.map((r) => ({ ...r, [colId]: "" }));
    patchTableData(
      { columns: nextCols, rows: nextRows },
      { width: Math.max(widget.width, 110 + nextCols.length * 215) }
    );
    setEditingColId(colId);
  }

  function deleteColumn(colId: string) {
    if (!editable || data.columns.length <= 1) return;
    const nextCols = data.columns.filter((c) => c.id !== colId);
    patchTableData({ ...data, columns: nextCols });
    setHiddenColIds((prev) => prev.filter((id) => id !== colId));
  }

  function updateCellValue(
    originalRowIndex: number,
    colId: string,
    val: string
  ) {
    if (!editable) return;
    const nextRows = data.rows.map((r, idx) =>
      idx === originalRowIndex ? { ...r, [colId]: val } : r
    );
    patchTableData({ ...data, rows: nextRows });
  }

  function handleCellKeyDown(
    e: React.KeyboardEvent<HTMLInputElement>,
    displayedPos: number,
    originalRowIndex: number,
    colIndex: number
  ) {
    e.stopPropagation();

    if (e.key === "Escape") {
      e.preventDefault();
      setActiveCell(null);
      return;
    }

    if (e.key === "Tab") {
      e.preventDefault();
      const step = e.shiftKey ? -1 : 1;
      const nextColIdx = colIndex + step;
      if (nextColIdx >= 0 && nextColIdx < visibleColumns.length) {
        const curRow = displayedRows[displayedPos]?.row;
        if (curRow) {
          setActiveCell({
            rowId: curRow.id,
            colId: visibleColumns[nextColIdx].id,
          });
        }
        return;
      }
      const nextDispRow = displayedRows[displayedPos + step]?.row;
      if (nextDispRow) {
        const wrapCol =
          step > 0
            ? visibleColumns[0]
            : visibleColumns[visibleColumns.length - 1];
        if (wrapCol) {
          setActiveCell({ rowId: nextDispRow.id, colId: wrapCol.id });
        }
      }
      return;
    }

    if (e.key === "Enter") {
      e.preventDefault();
      const nextDisp = displayedRows[displayedPos + 1];
      const curCol = visibleColumns[colIndex];
      if (nextDisp && curCol) {
        setActiveCell({ rowId: nextDisp.row.id, colId: curCol.id });
      } else if (!searchQuery && !filterValue && !sortConfig) {
        insertRowAfter(originalRowIndex, false);
        // Focus same column on newly created row
        window.requestAnimationFrame(() => {
          const latestRows = widget.style.tableData?.rows;
          if (curCol && latestRows) {
            setActiveCell(null);
          }
        });
      }
      return;
    }

    if (e.key === "ArrowDown") {
      const nextDisp = displayedRows[displayedPos + 1];
      const curCol = visibleColumns[colIndex];
      if (nextDisp && curCol) {
        e.preventDefault();
        setActiveCell({ rowId: nextDisp.row.id, colId: curCol.id });
      }
      return;
    }

    if (e.key === "ArrowUp") {
      const prevDisp = displayedRows[displayedPos - 1];
      const curCol = visibleColumns[colIndex];
      if (prevDisp && curCol) {
        e.preventDefault();
        setActiveCell({ rowId: prevDisp.row.id, colId: curCol.id });
      }
    }
  }

  function handleExportCsv() {
    const csv = serializeWidgetToCsv(widget);
    if (csv) {
      downloadCsvContent(widget.content || "table-view", csv);
    }
  }

  function handleResetViewAndFit() {
    setSearchQuery("");
    setShowSearch(false);
    setFilterValue("");
    setSortConfig(null);
    setHiddenColIds([]);
    setActivePopover(null);
    if (editable) {
      const idealHeight = Math.max(
        340,
        132 + data.rows.length * (compactRows ? 46 : 58)
      );
      onUpdateWidget(widget.id, { height: idealHeight });
    }
  }

  const hasActiveFilter = Boolean(filterValue.trim());
  const hasActiveSort = Boolean(sortConfig);
  const rowHeightClass = compactRows ? "h-[46px]" : "h-[58px]";

  function renderTableBodyContent(inModal = false) {
    const dragEntireCard = !inModal && !isSelected;
    return (
      <div
        onPointerDown={(e) => {
          if (dragEntireCard) {
            e.preventDefault();
            onPointerDownHeader(e, widget);
            return;
          }
          stopCanvas(e);
        }}
        className={`flex flex-col flex-1 bg-white ${
          inModal ? "overflow-auto" : "overflow-visible"
        } ${
          dragEntireCard
            ? "cursor-grab active:cursor-grabbing select-none [&_*]:pointer-events-none"
            : ""
        }`}
      >
        {/* 1. MIRO 9-ICON MINIMALIST TOP ACTION BAR */}
        <div
          onPointerDown={(e) => {
            if (!inModal && e.target === e.currentTarget) {
              onPointerDownHeader(e, widget);
            }
          }}
          className="px-5 pt-3.5 pb-2 flex items-center justify-between gap-2 relative"
        >
          <div
            onPointerDown={stopCanvas}
            className="flex items-center gap-1 flex-wrap"
          >
            {/* Icon 1: Sync / Refresh View */}
            <button
              type="button"
              onClick={handleResetViewAndFit}
              title="Sync & Reset Filter/Sort"
              className="w-8 h-8 rounded-[7px] hover:bg-[#f2f2f4] text-[#1c1c1e] flex items-center justify-center transition cursor-pointer"
            >
              <RefreshCw className="w-[16px] h-[16px]" strokeWidth={1.85} />
            </button>

            {/* Icon 2: Table Columns / Add Column */}
            <button
              type="button"
              disabled={!editable}
              onClick={() => addColumn("text")}
              title="Add New Column"
              className="w-8 h-8 rounded-[7px] hover:bg-[#f2f2f4] disabled:opacity-40 text-[#1c1c1e] flex items-center justify-center transition cursor-pointer"
            >
              <Table2 className="w-[16px] h-[16px]" strokeWidth={1.85} />
            </button>

            {/* Icon 3: Row Density / Compact vs Spacious */}
            <button
              type="button"
              onClick={() => setCompactRows((v) => !v)}
              title={
                compactRows
                  ? "Ukuran Baris Lega (Default Miro)"
                  : "Ukuran Baris Rapat (Compact)"
              }
              className={`w-8 h-8 rounded-[7px] flex items-center justify-center transition cursor-pointer ${
                compactRows
                  ? "bg-[#eef2ff] text-[#4262ff]"
                  : "hover:bg-[#f2f2f4] text-[#1c1c1e]"
              }`}
            >
              <Rows3 className="w-[16px] h-[16px]" strokeWidth={1.85} />
            </button>

            {/* Icon 4: Filter Funnel */}
            <div className="relative">
              <button
                type="button"
                onClick={() =>
                  setActivePopover((p) => (p === "filter" ? null : "filter"))
                }
                title="Filter Baris"
                className={`relative w-8 h-8 rounded-[7px] flex items-center justify-center transition cursor-pointer ${
                  activePopover === "filter" || hasActiveFilter
                    ? "bg-[#eef2ff] text-[#4262ff]"
                    : "hover:bg-[#f2f2f4] text-[#1c1c1e]"
                }`}
              >
                <Filter className="w-[16px] h-[16px]" strokeWidth={1.85} />
                {hasActiveFilter && (
                  <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[#4262ff]" />
                )}
              </button>

              {activePopover === "filter" && (
                <div className="absolute left-0 top-10 z-50 w-64 rounded-xl bg-white border border-[#e5e5e8] shadow-[0_12px_32px_rgba(0,0,0,0.12)] p-3 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#1c1c1e]">
                      Filter Tabel
                    </span>
                    {hasActiveFilter && (
                      <button
                        type="button"
                        onClick={() => setFilterValue("")}
                        className="text-[11px] font-semibold text-[#4262ff] hover:underline cursor-pointer"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                  <select
                    value={filterColId || data.columns[0]?.id || ""}
                    onChange={(e) => setFilterColId(e.target.value)}
                    className="w-full rounded-lg border border-[#e2e2e6] bg-[#f9f9fb] px-2.5 py-1.5 text-xs text-[#1c1c1e] focus:outline-none focus:border-[#4262ff]"
                  >
                    {data.columns.map((c) => (
                      <option key={c.id} value={c.id}>
                        Kolom: {c.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={filterValue}
                    onKeyDown={stopCanvas}
                    onChange={(e) => setFilterValue(e.target.value)}
                    placeholder="Mengandung kata..."
                    className="w-full rounded-lg border border-[#e2e2e6] px-2.5 py-1.5 text-xs text-[#1c1c1e] focus:outline-none focus:border-[#4262ff]"
                  />
                </div>
              )}
            </div>

            {/* Icon 5: Sort Up/Down */}
            <div className="relative">
              <button
                type="button"
                onClick={() =>
                  setActivePopover((p) => (p === "sort" ? null : "sort"))
                }
                title="Urutkan Baris (Sort)"
                className={`relative w-8 h-8 rounded-[7px] flex items-center justify-center transition cursor-pointer ${
                  activePopover === "sort" || hasActiveSort
                    ? "bg-[#eef2ff] text-[#4262ff]"
                    : "hover:bg-[#f2f2f4] text-[#1c1c1e]"
                }`}
              >
                <ArrowUpDown className="w-[16px] h-[16px]" strokeWidth={1.85} />
                {hasActiveSort && (
                  <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[#4262ff]" />
                )}
              </button>

              {activePopover === "sort" && (
                <div className="absolute left-0 top-10 z-50 w-60 rounded-xl bg-white border border-[#e5e5e8] shadow-[0_12px_32px_rgba(0,0,0,0.12)] p-2 space-y-1 text-xs">
                  <div className="px-2 py-1 flex items-center justify-between">
                    <span className="font-semibold text-[#1c1c1e]">
                      Urutkan Berdasarkan
                    </span>
                    {sortConfig && (
                      <button
                        type="button"
                        onClick={() => setSortConfig(null)}
                        className="text-[11px] font-semibold text-[#4262ff] hover:underline cursor-pointer"
                      >
                        Normal
                      </button>
                    )}
                  </div>
                  {data.columns.map((c) => {
                    const isSortedAsc =
                      sortConfig?.colId === c.id && sortConfig.dir === "asc";
                    const isSortedDesc =
                      sortConfig?.colId === c.id && sortConfig.dir === "desc";
                    return (
                      <div
                        key={c.id}
                        className="px-2 py-1.5 rounded-lg hover:bg-[#f5f5f7] flex items-center justify-between gap-2"
                      >
                        <span className="truncate font-medium text-[#1c1c1e]">
                          {c.name}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setSortConfig(
                                isSortedAsc
                                  ? null
                                  : { colId: c.id, dir: "asc" }
                              )
                            }
                            className={`px-1.5 py-0.5 rounded text-[10.5px] font-semibold cursor-pointer ${
                              isSortedAsc
                                ? "bg-[#4262ff] text-white"
                                : "bg-[#eeeeef] text-[#555a6a] hover:bg-[#e2e2e5]"
                            }`}
                          >
                            A→Z
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setSortConfig(
                                isSortedDesc
                                  ? null
                                  : { colId: c.id, dir: "desc" }
                              )
                            }
                            className={`px-1.5 py-0.5 rounded text-[10.5px] font-semibold cursor-pointer ${
                              isSortedDesc
                                ? "bg-[#4262ff] text-white"
                                : "bg-[#eeeeef] text-[#555a6a] hover:bg-[#e2e2e5]"
                            }`}
                          >
                            Z→A
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Icon 6: Bullet / Row Numbers Toggle */}
            <button
              type="button"
              onClick={() => setShowRowNumbers((v) => !v)}
              title="Show / Hide Row Numbers"
              className={`w-8 h-8 rounded-[7px] flex items-center justify-center transition cursor-pointer ${
                !showRowNumbers
                  ? "bg-[#eef2ff] text-[#4262ff]"
                  : "hover:bg-[#f2f2f4] text-[#1c1c1e]"
              }`}
            >
              <List className="w-[16px] h-[16px]" strokeWidth={1.85} />
            </button>

            {/* Icon 7: Fields / Column Type & Visibility Settings */}
            <div className="relative">
              <button
                type="button"
                onClick={() =>
                  setActivePopover((p) => (p === "fields" ? null : "fields"))
                }
                title="Column & Field Type Settings"
                className={`w-8 h-8 rounded-[7px] flex items-center justify-center transition cursor-pointer ${
                  activePopover === "fields"
                    ? "bg-[#eef2ff] text-[#4262ff]"
                    : "hover:bg-[#f2f2f4] text-[#1c1c1e]"
                }`}
              >
                <SlidersHorizontal
                  className="w-[16px] h-[16px]"
                  strokeWidth={1.85}
                />
              </button>

              {activePopover === "fields" && (
                <div className="absolute left-0 top-10 z-50 w-72 rounded-xl bg-white border border-[#e5e5e8] shadow-[0_12px_32px_rgba(0,0,0,0.12)] p-3 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#1c1c1e]">
                      Columns &amp; Field Types
                    </span>
                    {editable && (
                      <button
                        type="button"
                        onClick={() => addColumn("text")}
                        className="text-[11px] font-semibold text-[#4262ff] hover:underline cursor-pointer"
                      >
                        + Add Column
                      </button>
                    )}
                  </div>
                  <div className="space-y-1.5 max-h-56 overflow-y-auto">
                    {data.columns.map((c) => {
                      const isHidden = hiddenColIds.includes(c.id);
                      return (
                        <div
                          key={c.id}
                          className="flex items-center justify-between gap-1.5 py-1 px-1.5 rounded-lg hover:bg-[#f6f6f8]"
                        >
                          <label className="flex items-center gap-2 min-w-0 flex-1 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={!isHidden}
                              onChange={() => {
                                setHiddenColIds((prev) =>
                                  isHidden
                                    ? prev.filter((id) => id !== c.id)
                                    : prev.length + 1 >= data.columns.length
                                      ? prev
                                      : [...prev, c.id]
                                );
                              }}
                              className="accent-[#4262ff] cursor-pointer"
                            />
                            <span className="truncate font-medium text-[#1c1c1e]">
                              {c.name}
                            </span>
                          </label>

                          {editable && (
                            <select
                              value={c.kind}
                              onChange={(e) => {
                                const nextKind = e.target
                                  .value as TableColumnDef["kind"];
                                const nextCols = data.columns.map((col) =>
                                  col.id === c.id
                                    ? { ...col, kind: nextKind }
                                    : col
                                );
                                patchTableData({ ...data, columns: nextCols });
                              }}
                              className="rounded border border-[#e2e2e6] bg-white px-1.5 py-0.5 text-[11px] text-[#555a6a] focus:outline-none"
                            >
                              <option value="text">Text</option>
                              <option value="status">Status</option>
                              <option value="priority">Priority</option>
                              <option value="owner">Owner</option>
                            </select>
                          )}

                          {editable && data.columns.length > 1 && (
                            <button
                              type="button"
                              onClick={() => deleteColumn(c.id)}
                              title="Delete column"
                              className="p-1 rounded hover:bg-rose-50 text-slate-400 hover:text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Icon 8: Share / Export CSV */}
            <button
              type="button"
              onClick={handleExportCsv}
              title="Export Table to .CSV"
              className="w-8 h-8 rounded-[7px] hover:bg-[#f2f2f4] text-[#1c1c1e] flex items-center justify-center transition cursor-pointer"
            >
              <Share className="w-[16px] h-[16px]" strokeWidth={1.85} />
            </button>

            {/* Icon 8B: Create Data-Linked Live Chart */}
            {onCreateLinkedChart && editable && (
              <button
                type="button"
                onClick={() => onCreateLinkedChart(widget)}
                title="Visualize Table as Live Chart (auto-updates with formulas)"
                className="h-8 px-2 rounded-[7px] bg-[#eef2ff] hover:bg-[#e1e8ff] text-[#3859ff] text-[11.5px] font-semibold inline-flex items-center gap-1 transition cursor-pointer"
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Chart</span>
              </button>
            )}

            {/* Icon 9: Inline Table Search */}
            <div className="flex items-center">
              <button
                type="button"
                onClick={() => {
                  setShowSearch((v) => {
                    if (v) setSearchQuery("");
                    return !v;
                  });
                }}
                title="Cari di dalam Tabel"
                className={`w-8 h-8 rounded-[7px] flex items-center justify-center transition cursor-pointer ${
                  showSearch || searchQuery
                    ? "bg-[#eef2ff] text-[#4262ff]"
                    : "hover:bg-[#f2f2f4] text-[#1c1c1e]"
                }`}
              >
                <Search className="w-[16px] h-[16px]" strokeWidth={1.85} />
              </button>

              {showSearch && (
                <div className="ml-1 flex items-center bg-[#f5f5f7] border border-[#e2e2e6] rounded-lg px-2.5 py-1">
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchQuery}
                    onKeyDown={(e) => {
                      e.stopPropagation();
                      if (e.key === "Escape") {
                        setSearchQuery("");
                        setShowSearch(false);
                      }
                    }}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari isi sel..."
                    className="w-36 bg-transparent text-xs text-[#1c1c1e] placeholder:text-[#8c909e] focus:outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      className="text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          {inModal && (
            <button
              type="button"
              onClick={() => setExpandedModal(false)}
              className="px-3 py-1.5 rounded-lg bg-[#f2f2f4] hover:bg-[#e6e6ea] text-xs font-semibold text-[#1c1c1e] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Minimize2 className="w-3.5 h-3.5" />
              Tutup Layar Penuh
            </button>
          )}
        </div>

        {/* 2. MIRO AIRY COLUMN HEADER ROW (`Title | Text | Text`) */}
        <div className="group/header flex items-center pt-2 pb-2.5 pr-4 select-none">
          {/* Blank Left Gutter matching Miro screenshot */}
          <div className="w-[88px] shrink-0" />

          <div className="flex-1 grid" style={{ gridTemplateColumns: `repeat(${visibleColumns.length}, minmax(140px, 1fr))` }}>
            {visibleColumns.map((col, cIdx) => {
              const isEditingCol = editingColId === col.id && editable;
              return (
                <div
                  key={col.id}
                  className={`px-4 py-1 flex items-center justify-between gap-1 ${
                    cIdx < visibleColumns.length - 1
                      ? "border-r border-[#f1f1f3]"
                      : ""
                  }`}
                >
                  {isEditingCol ? (
                    <input
                      type="text"
                      autoFocus
                      value={col.name}
                      onKeyDown={(e) => {
                        e.stopPropagation();
                        if (e.key === "Enter" || e.key === "Escape") {
                          setEditingColId(null);
                        }
                      }}
                      onBlur={() => setEditingColId(null)}
                      onChange={(e) => {
                        const nextCols = data.columns.map((c) =>
                          c.id === col.id ? { ...c, name: e.target.value } : c
                        );
                        patchTableData({ ...data, columns: nextCols });
                      }}
                      className="w-full rounded-md bg-white border border-[#4262ff] px-2 py-0.5 text-[13.5px] font-medium text-[#1c1c1e] focus:outline-none select-text"
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        if (editable) setEditingColId(col.id);
                      }}
                      title={
                        editable
                          ? "Click to rename column"
                          : col.name
                      }
                      className="text-left text-[13.5px] font-medium text-[#555a6a] hover:text-[#1c1c1e] truncate flex-1 cursor-pointer"
                    >
                      {col.name}
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {editable && (
            <button
              type="button"
              onClick={() => addColumn("text")}
              title="Tambah kolom di kanan"
              className="w-6 h-6 rounded-md opacity-0 group-hover/header:opacity-100 hover:bg-[#f2f2f4] text-[#787b86] hover:text-[#1c1c1e] flex items-center justify-center transition cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* 3. MIRO CLEAN DATA ROWS WITH LEFT GUTTER (`⋮⋮`, `↻+`, `3`, `4`, `5`, AND DARK `+` INSERT PILL) */}
        <div className="flex-1 flex flex-col pb-4 pr-4">
          {displayedRows.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#787b86]">
              Tidak ada baris yang cocok dengan pencarian/filter.
            </div>
          ) : (
            displayedRows.map(({ row, originalIndex }, dispIdx) => {
              const isRowActive = activeCell?.rowId === row.id;
              const isRowHovered = hoveredRowId === row.id;
              const showRowControls = isRowActive || isRowHovered;

              return (
                <div
                  key={row.id || originalIndex}
                  onMouseEnter={() => setHoveredRowId(row.id)}
                  onMouseLeave={() =>
                    setHoveredRowId((cur) => (cur === row.id ? null : cur))
                  }
                  onDragOver={(e) => {
                    if (draggingRowId && draggingRowId !== row.id) {
                      e.preventDefault();
                    }
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (draggingRowId && draggingRowId !== row.id) {
                      reorderRows(draggingRowId, row.id);
                    }
                    setDraggingRowId(null);
                  }}
                  className={`relative flex items-center ${rowHeightClass} ml-5 border-b border-[#eeeeef] transition-colors ${
                    draggingRowId === row.id ? "opacity-50 bg-[#f5f7ff]" : ""
                  }`}
                >
                  {/* Left Gutter: 6-Dot Drag Grip + Sync/Duplicate Action OR Clean Row Number (3, 4, 5) */}
                  <div className="w-[68px] shrink-0 flex items-center gap-2 pr-2 select-none">
                    {showRowControls && editable ? (
                      <>
                        <span
                          draggable
                          onDragStart={() => setDraggingRowId(row.id)}
                          onDragEnd={() => setDraggingRowId(null)}
                          title="Tarik untuk memindahkan urutan baris"
                          className="text-[#2b2d33] hover:text-black cursor-grab active:cursor-grabbing p-0.5 rounded hover:bg-[#f2f2f4]"
                        >
                          <GripVertical className="w-4 h-4" />
                        </span>

                        {isRowHovered && (
                          <div className="flex items-center gap-0.5">
                            <button
                              type="button"
                              onClick={() => duplicateRowAt(originalIndex)}
                              title="Duplikat baris ini"
                              className="p-1 rounded hover:bg-[#f2f2f4] text-[#4a4d57] hover:text-[#1c1c1e] cursor-pointer"
                            >
                              <RefreshCw className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteRowAt(originalIndex)}
                              title="Delete this row"
                              className="p-1 rounded hover:bg-rose-50 text-[#8c909e] hover:text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </>
                    ) : (
                      <span className="pl-1.5 text-[13.5px] text-[#787b86]">
                        {showRowNumbers ? dispIdx + 1 : "•"}
                      </span>
                    )}
                  </div>

                  {/* Floating Dark Charcoal `+` Row-Inserter Circle on the Left Divider Line (Exact Miro UX!) */}
                  {editable && isRowHovered && (
                    <button
                      type="button"
                      onClick={() => insertRowAfter(originalIndex, true)}
                      title="Sisipkan baris baru di bawah baris ini"
                      className="absolute -left-3 -bottom-3 z-30 w-6 h-6 rounded-full bg-[#2b2d33] hover:bg-[#111215] text-white shadow-[0_2px_8px_rgba(0,0,0,0.25)] flex items-center justify-center transition-transform hover:scale-110 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" strokeWidth={2.4} />
                    </button>
                  )}

                  {/* Row Cells Grid (No harsh vertical borders, floating rounded-pill blue card when focused!) */}
                  <div
                    className="flex-1 grid items-center h-full pr-6"
                    style={{
                      gridTemplateColumns: `repeat(${visibleColumns.length}, minmax(140px, 1fr))`,
                    }}
                  >
                    {visibleColumns.map((col, colIdx) => {
                      const val = row[col.id] ?? "";
                      const isCellFocused =
                        editable &&
                        activeCell?.rowId === row.id &&
                        activeCell?.colId === col.id;

                      // Status / Priority Interactive Pill Cell
                      if (
                        (col.kind === "status" || col.kind === "priority") &&
                        !isCellFocused
                      ) {
                        const options =
                          col.kind === "status"
                            ? STATUS_OPTIONS
                            : PRIORITY_OPTIONS;
                        return (
                          <div
                            key={col.id}
                            onClick={() => {
                              if (!editable) return;
                              if (!val) {
                                updateCellValue(
                                  originalIndex,
                                  col.id,
                                  options[0]
                                );
                              } else {
                                const idx = options.indexOf(
                                  val as never
                                );
                                const nextVal =
                                  idx >= 0
                                    ? options[(idx + 1) % options.length]
                                    : options[0];
                                updateCellValue(originalIndex, col.id, nextVal);
                              }
                            }}
                            onDoubleClick={() => {
                              if (editable) {
                                setActiveCell({ rowId: row.id, colId: col.id });
                              }
                            }}
                            className="h-full px-4 flex items-center cursor-pointer"
                          >
                            {val ? (
                              <span
                                className={`px-2.5 py-0.5 rounded-full border text-[12px] font-medium ${
                                  col.kind === "status"
                                    ? statusPillClass(val)
                                    : priorityPillClass(val)
                                }`}
                              >
                                {val}
                              </span>
                            ) : (
                              <span className="w-full h-7" />
                            )}
                          </div>
                        );
                      }

                      // Active Focused Cell: Signature Miro Floating Blue-Ring Rounded Box!
                      if (isCellFocused) {
                        return (
                          <div
                            key={col.id}
                            className="relative h-full flex items-center px-1 z-20"
                          >
                            <div className="w-full rounded-[14px] bg-white border-[1.5px] border-[#4262ff] shadow-[0_4px_18px_rgba(66,98,255,0.16)] px-3.5 py-2.5 flex items-center">
                              <input
                                ref={activeInputRef}
                                type="text"
                                value={val}
                                onPointerDown={stopCanvas}
                                onKeyDown={(e) =>
                                  handleCellKeyDown(
                                    e,
                                    dispIdx,
                                    originalIndex,
                                    colIdx
                                  )
                                }
                                onBlur={() => {
                                  setActiveCell((cur) =>
                                    cur?.rowId === row.id &&
                                    cur?.colId === col.id
                                      ? null
                                      : cur
                                  );
                                }}
                                onChange={(e) =>
                                  updateCellValue(
                                    originalIndex,
                                    col.id,
                                    e.target.value
                                  )
                                }
                                className="w-full bg-transparent text-[13.5px] text-[#1c1c1e] focus:outline-none select-text"
                              />
                            </div>
                          </div>
                        );
                      }

                      // Inactive Clean White Cell (supports =SUM, =AVG, =COUNT, =MIN, =MAX, =B1*C1 formulas!)
                      const evaluated = evaluateTableCell(val, data, originalIndex);
                      return (
                        <div
                          key={col.id}
                          onClick={() => {
                            setActivePopover(null);
                            if (editable) {
                              setActiveCell({ rowId: row.id, colId: col.id });
                            }
                          }}
                          title={
                            evaluated.isFormula
                              ? `Formula: ${val} → ${evaluated.display}`
                              : undefined
                          }
                          className="h-full px-4 flex items-center gap-1.5 cursor-text min-w-0"
                        >
                          {evaluated.isFormula && (
                            <span className="px-1 py-0.2 rounded bg-[#eef2ff] text-[#3859ff] text-[9.5px] font-bold shrink-0">
                              fx
                            </span>
                          )}
                          <span
                            className={`text-[13.5px] truncate ${
                              evaluated.isFormula
                                ? "font-semibold text-[#1c1c1e] tabular-nums"
                                : "text-[#1c1c1e]"
                            }`}
                          >
                            {evaluated.display}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    );
  }

  const borderStroke = isSelected
    ? "#4262ff"
    : peerSelectionColor
      ? peerSelectionColor
      : "#e2e2e6";

  return (
    <>
      <div
        onPointerDown={(e) => onPointerDownHeader(e, widget)}
        style={{
          left: widget.x,
          top: widget.y,
          width: widget.width,
          minHeight: widget.height,
          borderColor: borderStroke,
          borderWidth: isSelected || peerSelectionColor ? 1.5 : 1,
        }}
        className="absolute rounded-[2px] bg-white border shadow-[0_2px_10px_rgba(0,0,0,0.04)] flex flex-col select-none"
      >
        {/* TOP-LEFT FLOATING MIRO `[ 📗 Table view  ⤢  ⋮ ]` PILL */}
        <div
          onPointerDown={(e) => onPointerDownHeader(e, widget)}
          className="absolute -top-9 left-0 h-7 px-2.5 rounded-[8px] bg-white border border-[#e5e5e8] shadow-[0_1px_4px_rgba(0,0,0,0.06)] inline-flex items-center gap-1.5 text-[12px] font-medium text-[#1c1c1e] cursor-grab active:cursor-grabbing z-20"
        >
          {/* Green Miro Table Grid Badge */}
          <span className="w-4 h-4 rounded-[3.5px] bg-[#10b981]/15 text-[#0ca678] flex items-center justify-center shrink-0">
            <Table2 className="w-3 h-3" strokeWidth={2.2} />
          </span>

          {editingTitle && editable ? (
            <input
              type="text"
              autoFocus
              value={widget.content}
              onPointerDown={stopCanvas}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === "Enter" || e.key === "Escape") {
                  setEditingTitle(false);
                }
              }}
              onBlur={() => setEditingTitle(false)}
              onChange={(e) =>
                onUpdateWidget(widget.id, { content: e.target.value })
              }
              className="w-28 bg-white border border-[#4262ff] rounded px-1 py-0.2 text-[12px] font-medium text-[#1c1c1e] focus:outline-none select-text cursor-text"
            />
          ) : (
            <span
              onDoubleClick={(e) => {
                e.stopPropagation();
                if (editable) setEditingTitle(true);
              }}
              title="Tarik untuk geser Tabel, klik 2x untuk ganti nama"
              className="truncate max-w-[160px]"
            >
              {widget.content || "Table view"}
            </span>
          )}

          {widget.is_locked && (
            <Lock className="w-3 h-3 text-amber-600 shrink-0" />
          )}

          {/* Diagonal Expand Button (`⤢`) */}
          <button
            type="button"
            onPointerDown={stopCanvas}
            onClick={(e) => {
              e.stopPropagation();
              setExpandedModal(true);
            }}
            title="Perbesar tampilan penuh (Focus Table View)"
            className="w-5 h-5 rounded hover:bg-[#f2f2f4] text-[#4a4d57] hover:text-[#1c1c1e] flex items-center justify-center cursor-pointer"
          >
            <Maximize2 className="w-3 h-3" />
          </button>

          {/* Three Vertical Dots Menu (`⋮`) */}
          <div className="relative" onPointerDown={stopCanvas}>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setActivePopover((p) =>
                  p === "pill_more" ? null : "pill_more"
                );
              }}
              title="Menu Table view"
              className="w-5 h-5 rounded hover:bg-[#f2f2f4] text-[#4a4d57] hover:text-[#1c1c1e] flex items-center justify-center cursor-pointer"
            >
              <MoreVertical className="w-3 h-3" />
            </button>

            {activePopover === "pill_more" && (
              <div className="absolute left-0 top-7 z-50 w-48 rounded-xl bg-white border border-[#e5e5e8] shadow-[0_12px_28px_rgba(0,0,0,0.12)] p-1.5 space-y-0.5 text-xs">
                {editable && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setActivePopover(null);
                        setEditingTitle(true);
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[#f3f3f5] font-medium text-[#1c1c1e] cursor-pointer"
                    >
                      Ganti Nama Tabel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActivePopover(null);
                        insertRowAfter(data.rows.length - 1, true);
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[#f3f3f5] font-medium text-[#1c1c1e] cursor-pointer"
                    >
                      + Tambah Baris
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActivePopover(null);
                        addColumn("text");
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[#f3f3f5] font-medium text-[#1c1c1e] cursor-pointer"
                    >
                      + Add Column
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setActivePopover(null);
                    handleExportCsv();
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[#f3f3f5] font-medium text-[#1c1c1e] flex items-center justify-between cursor-pointer"
                >
                  <span>Export ke .CSV</span>
                  <Check className="w-3 h-3 text-emerald-600 opacity-0" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActivePopover(null);
                    if (typeof navigator !== "undefined" && navigator.clipboard) {
                      const csv = serializeWidgetToCsv(widget);
                      if (csv) void navigator.clipboard.writeText(csv);
                    }
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[#f3f3f5] font-medium text-[#1c1c1e] flex items-center gap-2 cursor-pointer"
                >
                  <Copy className="w-3 h-3 text-slate-500" />
                  <span>Copy isi sebagai CSV</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* 4 MIRO SELECTION CORNER CIRCLES WHEN SELECTED */}
        {isSelected && (
          <>
            <span className="absolute -top-[5px] -left-[5px] w-2.5 h-2.5 rounded-full bg-white border-[1.5px] border-[#4262ff] pointer-events-none z-30" />
            <span className="absolute -top-[5px] -right-[5px] w-2.5 h-2.5 rounded-full bg-white border-[1.5px] border-[#4262ff] pointer-events-none z-30" />
            <span className="absolute -bottom-[5px] -left-[5px] w-2.5 h-2.5 rounded-full bg-white border-[1.5px] border-[#4262ff] pointer-events-none z-30" />
          </>
        )}

        {renderTableBodyContent(false)}

        {renderAnchors()}
        {renderResizeHandle()}
      </div>

      {/* EXPANDED FULL-SCREEN FOCUS TABLE VIEW MODAL (`⤢`) */}
      {expandedModal &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            onPointerDown={(e) => {
              e.stopPropagation();
              setExpandedModal(false);
            }}
            className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-6"
          >
            <div
              onPointerDown={stopCanvas}
              className="w-full max-w-5xl max-h-[86vh] rounded-2xl bg-white border border-[#e2e2e6] shadow-2xl flex flex-col overflow-hidden"
            >
              <div className="px-5 py-3 border-b border-[#eeeeef] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded bg-[#10b981]/15 text-[#0ca678] flex items-center justify-center">
                    <Table2 className="w-3.5 h-3.5" />
                  </span>
                  <span className="text-sm font-bold text-[#1c1c1e]">
                    {widget.content || "Table view"}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setExpandedModal(false)}
                  className="p-1.5 rounded-lg hover:bg-[#f2f2f4] text-[#555a6a] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {renderTableBodyContent(true)}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
