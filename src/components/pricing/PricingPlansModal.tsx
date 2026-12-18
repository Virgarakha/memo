"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { createClient } from "@/lib/supabase/client";
import { formatRupiah, PLAN_CATALOG } from "@/lib/plans-and-templates";
import type { PlanTier } from "@/types/memo";
import {
  Building2,
  Check,
  Crown,
  Database,
  Lock,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";

interface PricingPlansModalProps {
  teamId: string;
  teamName: string;
  currentPlan: PlanTier;
  userId: string;
  highlightReason?: string | null;
  onPlanUpdated: (nextPlan: PlanTier) => void;
  onClose: () => void;
}

export default function PricingPlansModal({
  teamId,
  teamName,
  currentPlan,
  highlightReason,
  onPlanUpdated,
  onClose,
}: PricingPlansModalProps) {
  const supabase = useMemo(() => createClient(), []);
  const [billingCycle, setBillingCycle] = useState<"monthly" | "yearly">(
    "yearly"
  );
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  async function handleSyncPlanFromSupabase() {
    if (syncing) return;
    setSyncing(true);
    setSyncMessage(null);
    try {
      const { data, error } = await supabase
        .from("teams")
        .select("plan")
        .eq("id", teamId)
        .maybeSingle();

      if (error || !data) {
        throw new Error(error?.message || "Gagal memuat status paket.");
      }

      const dbPlan = (data.plan || "free") as PlanTier;
      if (dbPlan !== currentPlan) {
        onPlanUpdated(dbPlan);
        setSyncMessage(
          `Status paket berhasil disinkronkan dari Supabase: ${dbPlan.toUpperCase()} ✓`
        );
      } else {
        setSyncMessage(
          `Paket di Supabase saat ini masih ${dbPlan.toUpperCase()}.`
        );
      }
    } catch (err) {
      setSyncMessage(
        err instanceof Error
          ? err.message
          : "Gagal menyinkronkan status paket dari Supabase."
      );
    } finally {
      setSyncing(false);
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      onPointerDown={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) onClose();
      }}
      onWheel={(e) => e.stopPropagation()}
      className="fixed inset-0 z-50 bg-[#050038]/45 backdrop-blur-[3px] flex items-center justify-center p-3 sm:p-5 select-text"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 10 }}
        transition={{ type: "spring", stiffness: 440, damping: 30 }}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-[960px] max-h-[calc(100vh-28px)] overflow-y-auto rounded-[24px] bg-white border border-[#e6e6e2] shadow-[0_28px_72px_rgba(5,0,56,0.25)] p-5 sm:p-7"
      >
        {/* Top Header */}
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#eef2ff] text-[#4262ff] text-xs font-semibold mb-2">
              <Crown className="w-3.5 h-3.5" />
              <span>Paket Workspace • {teamName}</span>
            </div>
            <h2 className="font-miro-display text-2xl sm:text-[26px] font-bold text-[#050038]">
              Informasi Paket Kolaborasi Memo
            </h2>
            <p className="text-xs sm:text-sm text-[#656b81] mt-1">
              {highlightReason ||
                "Perbandingan fitur paket Free, Starter, dan Business pada workspace Anda."}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full hover:bg-[#f2f2f0] flex items-center justify-center text-[#4a4d57] transition cursor-pointer shrink-0"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        {/* Supabase-Only Plan Administration Banner */}
        <div className="mt-4 p-3.5 rounded-[14px] bg-[#f8f9fc] border border-[#dce0ea] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-[#1c1c1e]">
            <Database className="w-4 h-4 text-[#4262ff] shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-[#050038]">
                Pembayaran di Aplikasi Dihentikan — Paket Dikelola via Supabase
              </p>
              <p className="text-[#656b81] mt-0.5">
                Perubahan paket workspace (<code className="font-mono text-[#050038]">free</code>,{" "}
                <code className="font-mono text-[#050038]">starter</code>, atau{" "}
                <code className="font-mono text-[#050038]">business</code>) hanya dapat diubah langsung pada tabel{" "}
                <code className="font-mono text-[#050038]">public.teams</code> (kolom{" "}
                <code className="font-mono text-[#050038]">plan</code>) di Supabase.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={syncing}
            onClick={() => void handleSyncPlanFromSupabase()}
            className="px-3.5 py-2 rounded-xl bg-[#050038] hover:bg-[#151052] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? "animate-spin" : ""}`} />
            <span>Sinkronkan dari Supabase</span>
          </button>
        </div>

        <AnimatePresence>
          {syncMessage && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              className="mt-3 p-3 rounded-[12px] bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center justify-between gap-2"
            >
              <span>{syncMessage}</span>
              <button
                type="button"
                onClick={() => setSyncMessage(null)}
                className="text-emerald-700 hover:underline cursor-pointer"
              >
                Tutup
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Reference Billing Cycle Toggle & Current Active Tier */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#ecece8]">
          <div className="inline-flex items-center rounded-full bg-[#f3f3f0] p-1 border border-[#e5e5e1]">
            <button
              type="button"
              onClick={() => setBillingCycle("monthly")}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                billingCycle === "monthly"
                  ? "bg-white text-[#050038] shadow-2xs"
                  : "text-[#656b81] hover:text-[#1c1c1e]"
              }`}
            >
              Referensi Bulanan
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle("yearly")}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
                billingCycle === "yearly"
                  ? "bg-white text-[#050038] shadow-2xs"
                  : "text-[#656b81] hover:text-[#1c1c1e]"
              }`}
            >
              <span>Referensi Tahunan</span>
              <span className="px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                Hemat 20%
              </span>
            </button>
          </div>

          <div className="text-xs text-[#656b81] flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>
              Paket aktif saat ini:{" "}
              <strong className="uppercase text-[#050038]">{currentPlan}</strong>
            </span>
          </div>
        </div>

        {/* 3-Column Plan Comparison Grid (Read-Only / Managed via Supabase) */}
        <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-4">
          {PLAN_CATALOG.map((plan) => {
            const isCurrent = currentPlan === plan.id;
            const displayPrice =
              plan.id === "free"
                ? 0
                : billingCycle === "yearly"
                  ? plan.yearlyMonthlyPriceIdr
                  : plan.monthlyPriceIdr;
            const isPopular = plan.id === "starter";
            const isBusiness = plan.id === "business";

            return (
              <div
                key={plan.id}
                className={`rounded-[20px] p-5 flex flex-col justify-between border transition ${
                  isPopular
                    ? "border-2 border-[#4262ff] bg-[#fbfcff] shadow-[0_12px_32px_rgba(66,98,255,0.10)]"
                    : isBusiness
                      ? "border-[#d8dce8] bg-gradient-to-b from-[#f8f9fc] to-white"
                      : "border-[#e6e6e2] bg-white"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {isBusiness ? (
                        <Building2 className="w-4.5 h-4.5 text-[#050038]" />
                      ) : isPopular ? (
                        <Sparkles className="w-4.5 h-4.5 text-[#4262ff]" />
                      ) : null}
                      <h3 className="text-lg font-bold text-[#050038]">
                        {plan.name}
                      </h3>
                    </div>
                    {plan.badge && (
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-bold ${
                          isPopular
                            ? "bg-[#4262ff] text-white"
                            : "bg-[#ffd02f] text-[#050038]"
                        }`}
                      >
                        {plan.badge}
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-[#656b81] mt-1.5 min-h-[34px]">
                    {plan.tagline}
                  </p>

                  <div className="mt-4 pb-4 border-b border-[#ecece8]">
                    <div className="flex items-baseline gap-1">
                      <span className="text-2xl font-extrabold text-[#050038]">
                        {displayPrice === 0
                          ? "Rp 0"
                          : formatRupiah(displayPrice)}
                      </span>
                      {displayPrice > 0 && (
                        <span className="text-xs text-[#656b81]">/ bulan</span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#787b86] mt-0.5">
                      {plan.id === "free"
                        ? "Paket default"
                        : `Nilai kolom Supabase: '${plan.id}'`}
                    </p>
                  </div>

                  <ul className="mt-4 space-y-2.5 text-xs text-[#1c1c1e]">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2">
                        <Check className="w-4 h-4 text-[#4262ff] shrink-0 mt-0.5" />
                        <span className="leading-snug">{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-6">
                  {isCurrent ? (
                    <div className="w-full py-2.5 px-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center justify-center gap-1.5">
                      <Check className="w-4 h-4 text-emerald-600" />
                      <span>Paket Aktif Saat Ini</span>
                    </div>
                  ) : (
                    <div className="w-full py-2.5 px-4 rounded-xl bg-[#f3f4f8] border border-[#e2e5ef] text-[#656b81] text-xs font-semibold flex items-center justify-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-[#787b86]" />
                      <span>Diatur lewat Supabase ({plan.id})</span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </motion.div>
    </motion.div>
  );
}
