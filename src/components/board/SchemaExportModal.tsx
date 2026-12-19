"use client";

import { useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  generateDrizzleSchema,
  generatePostgresSql,
  generatePrismaSchema,
  parseSqlToDbTableWidgets,
} from "@/lib/schema-codegen";
import { copyTextSafe } from "@/lib/id";
import type { CanvasWidget } from "@/types/memo";
import { Check, Copy, Database, Download, Upload, X } from "lucide-react";

interface SchemaExportModalProps {
  open: boolean;
  boardId: string;
  activePageId: string;
  userId: string | null;
  authorName: string;
  widgets: CanvasWidget[];
  canEdit: boolean;
  onImportDbWidgets: (widgets: CanvasWidget[], label: string) => void;
  onClose: () => void;
}

const SAMPLE_IMPORT_SQL = `CREATE TABLE public.users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  full_name text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES public.users(id),
  name text NOT NULL,
  is_public boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);`;

export default function SchemaExportModal({
  open,
  boardId,
  activePageId,
  userId,
  authorName,
  widgets,
  canEdit,
  onImportDbWidgets,
  onClose,
}: SchemaExportModalProps) {
  const [tab, setTab] = useState<"sql" | "prisma" | "drizzle" | "import">("sql");
  const [sqlDraft, setSqlDraft] = useState(SAMPLE_IMPORT_SQL);
  const [copied, setCopied] = useState(false);

  const sqlOut = useMemo(() => generatePostgresSql(widgets), [widgets]);
  const prismaOut = useMemo(() => generatePrismaSchema(widgets), [widgets]);
  const drizzleOut = useMemo(() => generateDrizzleSchema(widgets), [widgets]);

  const activeCode =
    tab === "prisma" ? prismaOut : tab === "drizzle" ? drizzleOut : sqlOut;

  function handleCopy() {
    void copyTextSafe(activeCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  }

  function handleDownload() {
    const filename =
      tab === "prisma"
        ? "schema.prisma"
        : tab === "drizzle"
          ? "schema.ts"
          : "migration.sql";
    const blob = new Blob([activeCode], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 600);
  }

  function handleImportSql() {
    if (!canEdit || !sqlDraft.trim()) return;
    const generated = parseSqlToDbTableWidgets(sqlDraft, {
      boardId,
      pageId: activePageId,
      userId,
      authorName,
    });
    if (generated.length === 0) return;
    const tableCount = generated.filter((w) => w.type === "db_table").length;
    onImportDbWidgets(
      generated,
      `Imported ${tableCount} interactive DB table(s) from SQL`
    );
    onClose();
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6">
      <div
        onClick={onClose}
        className="absolute inset-0 bg-[#191812]/50 backdrop-blur-xs"
      />
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 10 }}
        className="relative z-10 w-full max-w-3xl max-h-[86dvh] rounded-2xl bg-white border border-[#e4e4e0] shadow-2xl overflow-hidden flex flex-col"
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[#ecece9] bg-[#fafaf9] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-xl bg-[#eef2ff] text-[#3859ff] flex items-center justify-center">
              <Database className="w-4 h-4" />
            </span>
            <div>
              <h3 className="text-[14.5px] font-bold text-[#1c1c1e]">
                2-Way Visual Database Designer
              </h3>
              <p className="text-[11.5px] text-[#6d7078]">
                Generate PostgreSQL, Prisma, or Drizzle from canvas DB Tables —
                or import SQL into interactive nodes.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-lg hover:bg-[#ecece9] flex items-center justify-center text-[#555861] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-5 py-2.5 border-b border-[#f0f0ec] flex items-center justify-between gap-2 flex-wrap">
          <div className="inline-flex p-1 rounded-[10px] bg-[#efefec]">
            {(
              [
                { id: "sql", label: "PostgreSQL SQL" },
                { id: "prisma", label: "Prisma" },
                { id: "drizzle", label: "Drizzle ORM" },
                { id: "import", label: "SQL → Visual ERD" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`h-7 px-2.5 rounded-[7px] text-[12px] font-semibold transition cursor-pointer ${
                  tab === t.id
                    ? "bg-white text-[#1c1c1e] shadow-2xs"
                    : "text-[#63656e] hover:text-[#1c1c1e]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab !== "import" && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleCopy}
                className="h-7.5 px-2.5 rounded-lg border border-[#dededc] hover:bg-[#f4f4f1] text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copied ? "Copied" : "Copy"}</span>
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className="h-7.5 px-2.5 rounded-lg bg-[#3859ff] hover:bg-[#314cd9] text-white text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download</span>
              </button>
            </div>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {tab === "import" ? (
            <div className="space-y-3">
              <p className="text-[12px] text-[#555861]">
                Paste PostgreSQL <code>CREATE TABLE</code> DDL below to generate
                editable visual DB Table cards and Crow&apos;s Foot FK connectors
                on the canvas.
              </p>
              <textarea
                rows={12}
                value={sqlDraft}
                onChange={(e) => setSqlDraft(e.target.value)}
                className="w-full p-3.5 rounded-xl bg-[#18191e] text-[#e8eaed] font-mono text-[12px] leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#3859ff] select-text"
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={!canEdit || !sqlDraft.trim()}
                  onClick={handleImportSql}
                  className="h-9 px-4 rounded-xl bg-[#3859ff] hover:bg-[#314cd9] disabled:opacity-50 text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Generate Visual DB Tables on Canvas</span>
                </button>
              </div>
            </div>
          ) : (
            <pre className="p-4 rounded-xl bg-[#18191e] text-[#e8eaed] font-mono text-[12px] leading-relaxed overflow-x-auto max-h-[55dvh] select-text">
              {activeCode}
            </pre>
          )}
        </div>
      </motion.div>
    </div>
  );
}
