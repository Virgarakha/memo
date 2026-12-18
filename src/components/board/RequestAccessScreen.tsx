"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { CheckCircle2, Lock, RefreshCw, Send } from "lucide-react";

interface RequestAccessScreenProps {
  boardId: string;
  userId: string;
  userEmail: string;
  existingStatus: string | null;
}

export default function RequestAccessScreen({
  boardId,
  userId,
  userEmail,
  existingStatus,
}: RequestAccessScreenProps) {
  const router = useRouter();
  const [role, setRole] = useState<"editor" | "commenter" | "viewer">("editor");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<string | null>(existingStatus);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleRequest(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    const supabase = createClient();

    const { error: upsertErr } = await supabase
      .from("board_access_requests")
      .upsert(
        {
          board_id: boardId,
          requester_id: userId,
          requester_email: userEmail.toLowerCase(),
          requested_role: role,
          message: message.trim(),
          status: "pending",
        },
        { onConflict: "board_id,requester_id" }
      );

    setSubmitting(false);
    if (upsertErr) {
      setError(upsertErr.message);
      return;
    }
    setStatus("pending");
  }

  return (
    <div className="min-h-screen bg-[#fbfaf8] flex items-center justify-center p-6">
      <div className="w-full max-w-md rounded-3xl bg-white border border-slate-200 shadow-lg p-8 text-center">
        <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center mx-auto mb-4">
          <Lock className="w-6 h-6" />
        </div>
        <h1 className="text-xl font-bold text-slate-900">
          Board ini bersifat privat
        </h1>
        <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
          Anda masuk sebagai <strong>{userEmail}</strong>. Kirim permintaan
          akses kepada pemilik board untuk mulai berkolaborasi.
        </p>

        {status === "pending" ? (
          <div className="mt-6 p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs space-y-3">
            <div className="flex items-center justify-center gap-2 font-bold text-sm">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              Permintaan Akses Terkirim
            </div>
            <p>
              Menunggu persetujuan pemilik board. Begitu disetujui, klik tombol
              di bawah untuk langsung masuk ke kanvas.
            </p>
            <button
              type="button"
              onClick={() => router.refresh()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-semibold cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Cek Status Persetujuan
            </button>
          </div>
        ) : (
          <form onSubmit={handleRequest} className="mt-6 space-y-3.5 text-left">
            {error && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                {error}
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Level Akses yang Diminta
              </label>
              <select
                value={role}
                onChange={(e) =>
                  setRole(e.target.value as "editor" | "commenter" | "viewer")
                }
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:border-indigo-500"
              >
                <option value="editor">Can Edit (Editor)</option>
                <option value="commenter">Can Comment (Commenter)</option>
                <option value="viewer">Can View (Viewer)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Pesan Singkat (Opsional)
              </label>
              <textarea
                rows={2}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Halo, mohon izin akses edit untuk sprint ini..."
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:border-indigo-500"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              {submitting ? "Mengirim..." : "Ask for Access"}
            </button>
          </form>
        )}

        <div className="mt-6 pt-4 border-t border-slate-100">
          <Link
            href="/dashboard"
            className="text-xs font-semibold text-indigo-600 hover:underline"
          >
            ← Kembali ke Workspace Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
