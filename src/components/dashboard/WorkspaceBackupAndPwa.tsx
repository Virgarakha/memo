"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  exportFullTeamBackup,
  importTeamBackupBundle,
  type MemoWorkspaceBackupBundle,
} from "@/lib/workspace-backup";
import { Download, HardDriveDownload, Loader2, Smartphone, Upload } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface WorkspaceBackupAndPwaProps {
  teamId: string;
  teamName: string;
  userId: string;
  authorName: string;
  onRestored: () => void;
}

export default function WorkspaceBackupAndPwa({
  teamId,
  teamName,
  userId,
  authorName,
  onRestored,
}: WorkspaceBackupAndPwaProps) {
  const supabase = useMemo(() => createClient(), []);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [busy, setBusy] = useState<"export" | "import" | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    function handleBeforeInstall(e: Event) {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    }
    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    return () =>
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
  }, []);

  async function handleInstallPwa() {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const res = await deferredPrompt.userChoice;
    if (res.outcome === "accepted") {
      setStatusMsg("Memo App installed!");
      setDeferredPrompt(null);
    }
  }

  async function handleExportBackup() {
    if (busy || !teamId) return;
    setBusy("export");
    setStatusMsg(null);
    try {
      const bundle = await exportFullTeamBackup(supabase, teamId, teamName);
      const blob = new Blob([JSON.stringify(bundle, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${teamName.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "memo"}-${new Date().toISOString().slice(0, 10)}.memo-workspace.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 800);
      setStatusMsg(
        `Backed up ${bundle.boards.length} board(s) locally ✓`
      );
    } catch (err) {
      setStatusMsg(
        err instanceof Error ? err.message : "Failed to export backup"
      );
    } finally {
      setBusy(null);
    }
  }

  async function handleImportBackup(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !teamId) return;
    setBusy("import");
    setStatusMsg(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as MemoWorkspaceBackupBundle;
      const result = await importTeamBackupBundle(
        supabase,
        parsed,
        teamId,
        userId,
        authorName
      );
      setStatusMsg(
        `Restored ${result.importedBoards} board(s) & ${result.importedWidgets} items ✓`
      );
      onRestored();
    } catch (err) {
      setStatusMsg(
        err instanceof Error ? err.message : "Invalid backup JSON file"
      );
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="pt-2.5 border-t border-[#ecece9] space-y-1.5 text-[12px]">
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,.memo-workspace.json"
        onChange={(e) => void handleImportBackup(e)}
        className="hidden"
      />
      <p className="px-2.5 text-[10.5px] font-semibold uppercase tracking-wider text-[#8e8e93] flex items-center gap-1.5">
        <HardDriveDownload className="w-3 h-3" />
        <span>Local Backup &amp; App</span>
      </p>

      <div className="grid grid-cols-2 gap-1.5 px-1">
        <button
          type="button"
          disabled={busy !== null}
          onClick={() => void handleExportBackup()}
          title="Export all boards & pages as .memo-workspace.json"
          className="h-7 px-2 rounded-[7px] border border-[#e4e4e0] bg-white hover:bg-[#f4f4f1] text-[#1c1c1e] text-[11px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
        >
          {busy === "export" ? (
            <Loader2 className="w-3 h-3 animate-spin" />
          ) : (
            <Download className="w-3 h-3" />
          )}
          <span>Backup</span>
        </button>
        <button
          type="button"
          disabled={busy !== null}
          onClick={() => fileInputRef.current?.click()}
          title="Restore boards from a .memo-workspace.json backup"
          className="h-7 px-2 rounded-[7px] border border-[#e4e4e0] bg-white hover:bg-[#f4f4f1] text-[#1c1c1e] text-[11px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
        >
          {busy === "import" ? (
            <Loader2 className="w-3 h-3 animate-spin" />
          ) : (
            <Upload className="w-3 h-3" />
          )}
          <span>Restore</span>
        </button>
      </div>

      {deferredPrompt && (
        <div className="px-1">
          <button
            type="button"
            onClick={() => void handleInstallPwa()}
            className="w-full h-7.5 px-2.5 rounded-[7px] bg-[#191812] hover:bg-[#312f27] text-white text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Smartphone className="w-3 h-3" />
            <span>Install Memo App (PWA)</span>
          </button>
        </div>
      )}

      {statusMsg && (
        <p className="px-2.5 text-[10.5px] text-emerald-700 font-medium leading-snug">
          {statusMsg}
        </p>
      )}
    </div>
  );
}
