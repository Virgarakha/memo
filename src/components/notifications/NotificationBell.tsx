"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { createClient } from "@/lib/supabase/client";
import type { AppNotification } from "@/types/memo";
import {
  AtSign,
  Bell,
  CheckCheck,
  KeyRound,
  MessageSquare,
  Sparkles,
  Trash2,
  UserPlus,
} from "lucide-react";

interface NotificationBellProps {
  userId: string | null;
  refreshTick?: number;
}

function NotifKindIcon({ kind }: { kind: string }) {
  switch (kind) {
    case "mention":
      return <AtSign className="w-3.5 h-3.5 text-[#4262ff]" />;
    case "comment_reply":
      return <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />;
    case "access_request":
      return <KeyRound className="w-3.5 h-3.5 text-amber-600" />;
    case "team_invite":
      return <UserPlus className="w-3.5 h-3.5 text-violet-600" />;
    default:
      return <Sparkles className="w-3.5 h-3.5 text-sky-600" />;
  }
}

export default function NotificationBell({
  userId,
  refreshTick = 0,
}: NotificationBellProps) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AppNotification[]>([]);

  const loadNotifications = useCallback(async () => {
    if (!userId) return;
    const { data } = await supabase
      .from("notifications")
      .select("*")
      .eq("recipient_id", userId)
      .order("created_at", { ascending: false })
      .limit(25);
    if (data) {
      setItems(data);
    }
  }, [supabase, userId]);

  useEffect(() => {
    if (!userId) return;
    const timer = window.setTimeout(() => {
      void loadNotifications();
    }, 10);

    function onFocus() {
      void loadNotifications();
    }
    window.addEventListener("focus", onFocus);
    const poll = window.setInterval(() => {
      void loadNotifications();
    }, 18_000);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("focus", onFocus);
      window.clearInterval(poll);
    };
  }, [loadNotifications, refreshTick, userId]);

  useEffect(() => {
    function onOutside(ev: PointerEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(ev.target as Node)
      ) {
        setOpen(false);
      }
    }
    window.addEventListener("pointerdown", onOutside, true);
    return () => window.removeEventListener("pointerdown", onOutside, true);
  }, []);

  if (!userId) return null;

  const unreadCount = items.filter((n) => !n.is_read).length;

  async function handleMarkAllRead() {
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
    await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("recipient_id", userId!)
      .eq("is_read", false);
  }

  async function handleClickNotification(notif: AppNotification) {
    setOpen(false);
    if (!notif.is_read) {
      setItems((prev) =>
        prev.map((n) => (n.id === notif.id ? { ...n, is_read: true } : n))
      );
      await supabase
        .from("notifications")
        .update({ is_read: true })
        .eq("id", notif.id);
    }
    if (notif.link_url) {
      router.push(notif.link_url);
    }
  }

  async function handleClearAll() {
    setItems([]);
    await supabase.from("notifications").delete().eq("recipient_id", userId!);
  }

  return (
    <div ref={containerRef} className="relative flex items-center shrink-0">
      <button
        type="button"
        onClick={() => {
          const nextOpen = !open;
          setOpen(nextOpen);
          if (nextOpen) void loadNotifications();
        }}
        title="Notifikasi (@mention, komentar, undangan tim)"
        className={`relative w-8 h-8 rounded-[8px] flex items-center justify-center transition cursor-pointer ${
          open
            ? "bg-[#e8ecff] text-[#4262ff]"
            : "text-[#1c1c1e] hover:bg-[#f2f2f3]"
        }`}
      >
        <Bell className="w-[17px] h-[17px]" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-white">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 480, damping: 30 }}
            className="absolute right-0 top-10 z-50 w-84 rounded-[18px] bg-white border border-[#e5e5e1] shadow-[0_16px_42px_rgba(5,0,56,0.16)] overflow-hidden text-xs"
          >
            <div className="px-4 py-3 border-b border-[#ecece8] flex items-center justify-between gap-2">
              <span className="font-bold text-[13px] text-[#050038]">
                Notifikasi {unreadCount > 0 ? `(${unreadCount} baru)` : ""}
              </span>
              <div className="flex items-center gap-1.5">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={() => void handleMarkAllRead()}
                    title="Tandai semua dibaca"
                    className="px-2 py-1 rounded-lg hover:bg-[#eef2ff] text-[#4262ff] font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    <span>Dibaca</span>
                  </button>
                )}
                {items.length > 0 && (
                  <button
                    type="button"
                    onClick={() => void handleClearAll()}
                    title="Bersihkan semua"
                    className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="max-h-80 overflow-y-auto divide-y divide-[#f1f1ef]">
              {items.length === 0 ? (
                <div className="py-10 px-4 text-center text-[#656b81] space-y-1">
                  <Bell className="w-6 h-6 text-slate-300 mx-auto" />
                  <p className="font-semibold text-[#1c1c1e]">
                    Belum ada notifikasi
                  </p>
                  <p className="text-[11px]">
                    Sebut <code>@nama</code> pada komentar board atau undang anggota tim untuk menerima notifikasi.
                  </p>
                </div>
              ) : (
                items.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => void handleClickNotification(n)}
                    className={`w-full px-4 py-3 text-left flex items-start gap-2.5 hover:bg-[#f7f8fc] transition cursor-pointer ${
                      !n.is_read ? "bg-[#eef2ff]/45" : "bg-white"
                    }`}
                  >
                    <span className="mt-0.5 w-7 h-7 rounded-full bg-[#f3f4f8] flex items-center justify-center shrink-0">
                      <NotifKindIcon kind={n.kind} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <p className="font-bold text-[#050038] truncate">
                          {n.title}
                        </p>
                        {!n.is_read && (
                          <span className="w-2 h-2 rounded-full bg-[#4262ff] shrink-0" />
                        )}
                      </div>
                      {n.body && (
                        <p className="text-[11.5px] text-[#4a4d57] line-clamp-2 mt-0.5 leading-snug">
                          {n.body}
                        </p>
                      )}
                      <p className="text-[10px] text-[#8b909e] mt-1">
                        {new Date(n.created_at).toLocaleString("id-ID", {
                          day: "numeric",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                    </div>
                  </button>
                ))
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
