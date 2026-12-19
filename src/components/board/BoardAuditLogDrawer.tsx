"use client";

import { useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import { createClient } from "@/lib/supabase/client";
import type { BoardAuditLog } from "@/types/memo";
import {
  Download,
  Loader2,
  RefreshCw,
  ShieldCheck,
  X,
} from "lucide-react";

interface BoardAuditLogDrawerProps {
  open: boolean;
  boardId: string;
  boardTitle: string;
  onClose: () => void;
}

export default function BoardAuditLogDrawer({
  open,
  boardId,
  boardTitle,
  onClose,
}: BoardAuditLogDrawerProps) {
  const supabase = useMemo(() => createClient(), []);
  const [logs, setLogs] = useState<BoardAuditLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [actorFilter, setActorFilter] = useState("ALL");
  const [actionFilter, setActionFilter] = useState("ALL");

  async function fetchLogs() {
    setLoading(true);
    const { data } = await supabase
      .from("board_audit_logs")
      .select("*")
      .eq("board_id", boardId)
      .order("created_at", { ascending: false })
      .limit(120);
    setLogs((data as BoardAuditLog[] | null) ?? []);
    setLoading(false);
  }

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    async function load() {
      setLoading(true);
      const { data } = await supabase
        .from("board_audit_logs")
        .select("*")
        .eq("board_id", boardId)
        .order("created_at", { ascending: false })
        .limit(120);
      if (!cancelled) {
        setLogs((data as BoardAuditLog[] | null) ?? []);
        setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [open, boardId, supabase]);

  const actors = useMemo(
    () => Array.from(new Set(logs.map((l) => l.actor_name).filter(Boolean))),
    [logs]
  );

  const actions = useMemo(
    () => Array.from(new Set(logs.map((l) => l.action).filter(Boolean))),
    [logs]
  );

  const filtered = useMemo(
    () =>
      logs.filter((l) => {
        if (actorFilter !== "ALL" && l.actor_name !== actorFilter) return false;
        if (actionFilter !== "ALL" && l.action !== actionFilter) return false;
        return true;
      }),
    [logs, actorFilter, actionFilter]
  );

  function handleExportCsv() {
    const header = ["Timestamp", "Actor", "Action", "Target", "Summary"];
    const rows = filtered.map((l) =>
      [l.created_at, l.actor_name, l.action, l.target_type, l.summary]
        .map((cell) => `"${String(cell || "").replace(/"/g, '""')}"`)
        .join(",")
    );
    const csv = [header.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${boardTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "board"}-audit-log.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 600);
  }

  if (!open) return null;

  return (
    <motion.aside
      initial={{ opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 24 }}
      transition={{ duration: 0.16 }}
      className="fixed right-2 sm:right-3 top-14 sm:top-16 bottom-3 z-40 w-[calc(100vw-16px)] sm:w-[360px] rounded-2xl bg-white border border-[#e4e4e0] shadow-2xl flex flex-col overflow-hidden"
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-[#ecece9] bg-[#fafaf9] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <ShieldCheck className="w-4 h-4 text-[#3859ff] shrink-0" />
          <div className="min-w-0">
            <h3 className="text-[13.5px] font-bold text-[#1c1c1e] truncate">
              Board Audit Trail
            </h3>
            <p className="text-[10.5px] text-[#6d7078]">
              {filtered.length} recorded event(s)
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => void fetchLogs()}
            title="Refresh logs"
            className="w-7 h-7 rounded-lg hover:bg-[#ecece9] flex items-center justify-center text-[#555861] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={handleExportCsv}
            title="Export audit log to .CSV"
            className="h-7 px-2 rounded-lg bg-[#eef2ff] hover:bg-[#e0e7ff] disabled:opacity-45 text-[#3859ff] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
          >
            <Download className="w-3 h-3" />
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Audit Log"
            className="w-7 h-7 rounded-lg hover:bg-[#ecece9] flex items-center justify-center text-[#555861] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="px-3 py-2 border-b border-[#f0f0ec] grid grid-cols-2 gap-1.5 text-[11.5px]">
        <select
          value={actorFilter}
          onChange={(e) => setActorFilter(e.target.value)}
          className="h-7 px-2 rounded-lg border border-[#dededc] bg-white text-[#1c1c1e] cursor-pointer"
        >
          <option value="ALL">All members</option>
          {actors.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>
        <select
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          className="h-7 px-2 rounded-lg border border-[#dededc] bg-white text-[#1c1c1e] cursor-pointer"
        >
          <option value="ALL">All actions</option>
          {actions.map((act) => (
            <option key={act} value={act}>
              {act}
            </option>
          ))}
        </select>
      </div>

      {/* Timeline List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {loading && logs.length === 0 ? (
          <div className="py-10 flex justify-center">
            <Loader2 className="w-5 h-5 text-[#3859ff] animate-spin" />
          </div>
        ) : filtered.length === 0 ? (
          <p className="text-xs text-[#8e8e93] text-center py-10">
            No audit events recorded yet. Actions like creating items,
            protecting zones, exporting, or changing themes appear here.
          </p>
        ) : (
          filtered.map((entry) => (
            <div
              key={entry.id}
              className="rounded-xl border border-[#ecece9] bg-[#fcfcfb] px-3 py-2 space-y-1"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="px-1.5 py-0.5 rounded bg-[#eef2ff] text-[#3859ff] text-[10px] font-bold font-mono">
                  {entry.action}
                </span>
                <span className="text-[10px] text-[#8e8e93] tabular-nums">
                  {new Date(entry.created_at).toLocaleString("en-US", {
                    month: "short",
                    day: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </div>
              <p className="text-[12px] text-[#1c1c1e] leading-snug">
                {entry.summary}
              </p>
              <p className="text-[10.5px] text-[#7c7f88]">
                by <strong className="font-semibold">{entry.actor_name}</strong>{" "}
                · {entry.target_type}
              </p>
            </div>
          ))
        )}
      </div>
    </motion.aside>
  );
}
