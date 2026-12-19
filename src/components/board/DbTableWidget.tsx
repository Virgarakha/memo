"use client";

import { useMemo, useState } from "react";
import { generateUuid } from "@/lib/id";
import type {
  CanvasWidget,
  DbColumnDef,
  DbColumnType,
  DbTableWidgetData,
  WidgetStyle,
} from "@/types/memo";
import {
  Code2,
  Database,
  GripHorizontal,
  KeyRound,
  Link2,
  Lock,
  Plus,
  Trash2,
} from "lucide-react";

interface DbTableWidgetProps {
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
  onOpenSchemaExport?: () => void;
  renderResizeHandle: () => React.ReactNode;
  renderAnchors: () => React.ReactNode;
}

const DB_TYPES: DbColumnType[] = [
  "uuid",
  "text",
  "int",
  "bigint",
  "numeric",
  "boolean",
  "jsonb",
  "timestamptz",
  "date",
];

const DEFAULT_TABLE: DbTableWidgetData = {
  tableName: "users",
  schemaName: "public",
  accentColor: "#3859ff",
  columns: [
    { id: "c1", name: "id", dataType: "uuid", isPk: true, isNullable: false },
    {
      id: "c2",
      name: "email",
      dataType: "text",
      isUnique: true,
      isNullable: false,
    },
    { id: "c3", name: "full_name", dataType: "text", isNullable: true },
    {
      id: "c4",
      name: "created_at",
      dataType: "timestamptz",
      isNullable: false,
    },
  ],
};

function stopCanvas(e: React.SyntheticEvent) {
  e.stopPropagation();
}

export default function DbTableWidget({
  widget,
  editable,
  isSelected,
  peerSelectionColor,
  onPointerDownHeader,
  onUpdateWidget,
  onOpenSchemaExport,
  renderResizeHandle,
  renderAnchors,
}: DbTableWidgetProps) {
  const data: DbTableWidgetData = useMemo(
    () => widget.style.dbTableData ?? DEFAULT_TABLE,
    [widget.style.dbTableData]
  );

  const [newColName, setNewColName] = useState("");
  const [newColType, setNewColType] = useState<DbColumnType>("text");

  function patchTable(next: DbTableWidgetData) {
    if (!editable) return;
    onUpdateWidget(widget.id, {
      content: next.tableName,
      style: {
        ...widget.style,
        dbTableData: next,
      },
    });
  }

  function updateCol(colId: string, patch: Partial<DbColumnDef>) {
    patchTable({
      ...data,
      columns: data.columns.map((c) => (c.id === colId ? { ...c, ...patch } : c)),
    });
  }

  function handleAddColumn(e: React.FormEvent) {
    e.preventDefault();
    if (!editable || !newColName.trim()) return;
    const clean = newColName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]+/g, "_");
    const isLikelyFk = clean.endsWith("_id") && clean !== "id";
    const nextCol: DbColumnDef = {
      id: generateUuid(),
      name: clean || "new_column",
      dataType: isLikelyFk ? "uuid" : newColType,
      isFk: isLikelyFk,
      referencesTable: isLikelyFk ? clean.replace(/_id$/, "s") : undefined,
      isNullable: !isLikelyFk,
    };
    patchTable({ ...data, columns: [...data.columns, nextCol] });
    setNewColName("");
  }

  function deleteCol(colId: string) {
    if (!editable || data.columns.length <= 1) return;
    patchTable({
      ...data,
      columns: data.columns.filter((c) => c.id !== colId),
    });
  }

  const accent = data.accentColor || "#3859ff";
  const outlineStyle = isSelected
    ? "2.5px solid #4f46e5"
    : peerSelectionColor
      ? `2.5px solid ${peerSelectionColor}`
      : "1px solid #dcdce0";
  const unselectedDragClass = !isSelected
    ? "cursor-grab active:cursor-grabbing select-none [&_*]:pointer-events-none"
    : "";

  return (
    <div
      onPointerDown={(e) => {
        if (!isSelected) {
          e.preventDefault();
          onPointerDownHeader(e, widget);
        }
      }}
      style={{
        left: widget.x,
        top: widget.y,
        width: widget.width,
        minHeight: widget.height,
        outline: outlineStyle,
        opacity: widget.style.opacity ?? 1,
      }}
      className={`absolute rounded-xl bg-white shadow-lg flex flex-col overflow-hidden ${unselectedDragClass}`}
    >
      {/* Table Header */}
      <div
        onPointerDown={(e) => onPointerDownHeader(e, widget)}
        style={{ backgroundColor: accent }}
        className="px-3 py-2 text-white flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing"
      >
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          <Database className="w-3.5 h-3.5 shrink-0 opacity-90" />
          {editable ? (
            <input
              type="text"
              value={data.tableName}
              onPointerDown={stopCanvas}
              onKeyDown={stopCanvas}
              onChange={(e) => patchTable({ ...data, tableName: e.target.value })}
              className="font-mono font-bold text-xs text-white bg-transparent focus:bg-white/15 px-1 py-0.5 rounded focus:outline-none min-w-0 flex-1 select-text cursor-text"
            />
          ) : (
            <span className="font-mono font-bold text-xs truncate">
              {data.tableName}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {onOpenSchemaExport && (
            <button
              type="button"
              onPointerDown={stopCanvas}
              onClick={onOpenSchemaExport}
              title="Export SQL / Prisma / Drizzle Schema"
              className="h-5.5 px-1.5 rounded bg-white/18 hover:bg-white/30 text-white text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <Code2 className="w-3 h-3" />
              <span>SQL</span>
            </button>
          )}
          {widget.is_locked ? (
            <Lock className="w-3.5 h-3.5 text-amber-200" />
          ) : (
            <GripHorizontal className="w-3.5 h-3.5 opacity-70" />
          )}
        </div>
      </div>

      {/* Column Rows */}
      <div
        onPointerDown={stopCanvas}
        className="divide-y divide-[#f0f0ec] flex-1 bg-white text-[11.5px]"
      >
        {data.columns.map((col) => (
          <div
            key={col.id}
            className="group px-2.5 py-1.5 flex items-center gap-1.5 hover:bg-[#fafaf8]"
          >
            {/* PK / FK toggle pills */}
            <button
              type="button"
              disabled={!editable}
              onClick={() => updateCol(col.id, { isPk: !col.isPk })}
              title="Toggle Primary Key (PK)"
              className={`w-5 h-5 rounded flex items-center justify-center shrink-0 cursor-pointer ${
                col.isPk
                  ? "bg-amber-100 text-amber-700"
                  : "text-slate-300 hover:text-amber-600"
              }`}
            >
              <KeyRound className="w-3 h-3" />
            </button>
            <button
              type="button"
              disabled={!editable}
              onClick={() => updateCol(col.id, { isFk: !col.isFk })}
              title="Toggle Foreign Key (FK)"
              className={`w-5 h-5 rounded flex items-center justify-center shrink-0 cursor-pointer ${
                col.isFk
                  ? "bg-sky-100 text-sky-700"
                  : "text-slate-300 hover:text-sky-600"
              }`}
            >
              <Link2 className="w-3 h-3" />
            </button>

            {/* Column Name */}
            {editable ? (
              <input
                type="text"
                value={col.name}
                onKeyDown={stopCanvas}
                onChange={(e) => updateCol(col.id, { name: e.target.value })}
                className="font-mono font-semibold text-[#1c1c1e] bg-transparent focus:bg-[#f4f4f1] px-1 rounded focus:outline-none min-w-0 flex-1 select-text"
              />
            ) : (
              <span className="font-mono font-semibold text-[#1c1c1e] truncate flex-1">
                {col.name}
              </span>
            )}

            {/* Data Type */}
            {editable ? (
              <select
                value={col.dataType}
                onChange={(e) =>
                  updateCol(col.id, {
                    dataType: e.target.value as DbColumnType,
                  })
                }
                className="font-mono text-[10.5px] text-[#555861] bg-[#f4f4f1] rounded px-1 py-0.5 focus:outline-none cursor-pointer"
              >
                {DB_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            ) : (
              <span className="font-mono text-[10.5px] text-[#6d7078]">
                {col.dataType}
              </span>
            )}

            {/* Nullable / Delete */}
            {editable && (
              <button
                type="button"
                onClick={() =>
                  updateCol(col.id, { isNullable: !col.isNullable })
                }
                title={col.isNullable ? "Nullable (click for NOT NULL)" : "NOT NULL"}
                className={`px-1 py-0.2 rounded text-[9.5px] font-bold cursor-pointer ${
                  col.isNullable
                    ? "text-slate-400 hover:text-slate-700"
                    : "bg-slate-900 text-white"
                }`}
              >
                NN
              </button>
            )}
            {editable && data.columns.length > 1 && (
              <button
                type="button"
                onClick={() => deleteCol(col.id)}
                title="Remove column"
                className="opacity-0 group-hover:opacity-100 text-rose-500 hover:bg-rose-50 p-0.5 rounded cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            )}
          </div>
        ))}
      </div>

      {/* Add Column Form */}
      {editable && (
        <form
          onPointerDown={stopCanvas}
          onSubmit={handleAddColumn}
          className="px-2.5 py-1.5 border-t border-[#ecece9] bg-[#fafaf9] flex items-center gap-1.5"
        >
          <input
            type="text"
            value={newColName}
            onKeyDown={stopCanvas}
            onChange={(e) => setNewColName(e.target.value)}
            placeholder="+ column_name"
            className="flex-1 h-6.5 px-2 rounded border border-[#dededc] bg-white font-mono text-[11px] text-[#1c1c1e] focus:outline-none focus:border-[#3859ff]"
          />
          <select
            value={newColType}
            onChange={(e) => setNewColType(e.target.value as DbColumnType)}
            className="h-6.5 px-1 rounded border border-[#dededc] bg-white font-mono text-[10.5px] cursor-pointer"
          >
            {DB_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={!newColName.trim()}
            className="w-6.5 h-6.5 rounded bg-[#3859ff] hover:bg-[#314cd9] disabled:opacity-40 text-white flex items-center justify-center cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </form>
      )}

      {renderAnchors()}
      {renderResizeHandle()}
    </div>
  );
}
