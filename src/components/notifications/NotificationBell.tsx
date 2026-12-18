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
      return <MessageSquare className="w-3.5 h-3.5 text-[#1c1c1e]" />;
    case "access_request":
      return <KeyRound className="w-3.5 h-3.5 text-[#1c1c1e]" />;
    case "team_invite":
      return <UserPlus className="w-3.5 h-3.5 text-[#1c1c1e]" />;
    default:
      return <Bell className="w-3.5 h-3.5 text-[#656871]" />;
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
        title="Notifications"
        className={`relative w-8 h-8 rounded-[7px] flex items-center justify-center transition cursor-pointer ${
          open
            ? "bg-[#eef2ff] text-[#4262ff]"
            : "text-[#1c1c1e] hover:bg-[#f2f2f0]"
        }`}
      >
        <Bell className="w-4 h-4" strokeWidth={1.75} />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[15px] h-[15px] px-1 rounded-full bg-[#4262ff] text-white text-[9.5px] font-semibold flex items-center justify-center ring-2 ring-white tabular-nums">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.14 }}
            className="absolute right-0 top-10 z-50 w-80 rounded-[12px] bg-white border border-[#e4e4e0] shadow-[0_12px_32px_rgba(15,23,42,0.12)] overflow-hidden text-xs"
          >
            <div className="px-3.5 py-2.5 border-b border-[#ecece9] flex items-center justify-between gap-2">
              <span className="font-semibold text-[13px] text-[#1c1c1e]">
                Notifications{unreadCount > 0 ? ` (${unreadCount})` : ""}
              </span>
              <div className="flex items-center gap-1">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={() => void handleMarkAllRead()}
                    title="Mark all as read"
                    className="h-6 px-2 rounded-[6px] hover:bg-[#f4f4f2] text-[#4262ff] font-medium inline-flex items-center gap-1 cursor-pointer"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    <span>Mark read</span>
                  </button>
                )}
                {items.length > 0 && (
                  <button
                    type="button"
                    onClick={() => void handleClearAll()}
                    title="Clear all"
                    className="w-6 h-6 rounded-[6px] flex items-center justify-center text-[#8e8e93] hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="max-h-80 overflow-y-auto divide-y divide-[#f1f1ee]">
              {items.length === 0 ? (
                <div className="py-9 px-4 text-center text-[#6e6e73] space-y-1">
                  <p className="font-medium text-[#1c1c1e]">No notifications</p>
                  <p className="text-[11.5px]">
                    Mentions, comments, and team invites appear here.
                  </p>
                </div>
              ) : (
                items.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => void handleClickNotification(n)}
                    className={`w-full px-3.5 py-2.5 text-left flex items-start gap-2.5 hover:bg-[#f7f7f5] transition cursor-pointer ${
                      !n.is_read ? "bg-[#eef2ff]/35" : "bg-white"
                    }`}
                  >
                    <span className="mt-0.5 w-6 h-6 rounded-[6px] bg-[#f3f3f1] flex items-center justify-center shrink-0">
                      <NotifKindIcon kind={n.kind} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <p className="font-medium text-[#1c1c1e] truncate">
                          {n.title}
                        </p>
                        {!n.is_read && (
                          <span className="w-1.5 h-1.5 rounded-full bg-[#4262ff] shrink-0" />
                        )}
                      </div>
                      {n.body && (
                        <p className="text-[11.5px] text-[#656871] line-clamp-2 mt-0.5 leading-snug">
                          {n.body}
                        </p>
                      )}
                      <p className="text-[10.5px] text-[#8e8e93] mt-1">
                        {new Date(n.created_at).toLocaleString("en-US", {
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
