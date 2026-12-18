"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { createClient } from "@/lib/supabase/client";
import {
  formatRupiah,
  PLAN_CATALOG,
  type PlanDefinition,
} from "@/lib/plans-and-templates";
import PaymentInvoicePanel from "@/components/payments/PaymentInvoicePanel";
import type { PaymentChannel } from "@/lib/payment-gateway";
import type { PaymentOrder, PlanTier } from "@/types/memo";
import {
  ArrowRight,
  Building2,
  Check,
  CreditCard,
  Crown,
  Globe,
  Loader2,
  QrCode,
  ShieldCheck,
  Sparkles,
  Wallet,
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

const PAYMENT_CHANNELS: Array<{
  id: PaymentChannel;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: "QRIS",
    label: "Midtrans QRIS",
    desc: "GoPay, OVO, DANA, ShopeePay, Mobile Banking",
    icon: QrCode,
  },
  {
    id: "BCA_VA",
    label: "BCA Virtual Account",
    desc: "Verifikasi BCA otomatis 24 jam",
    icon: Wallet,
  },
  {
    id: "MANDIRI_VA",
    label: "Mandiri / BNI / BRI VA",
    desc: "Transfer Virtual Account semua bank",
    icon: CreditCard,
  },
  {
    id: "STRIPE",
    label: "Stripe International",
    desc: "Visa, Mastercard, Apple Pay, Google Pay",
    icon: Globe,
  },
];

export default function PricingPlansModal({
  teamId,
  teamName,
  currentPlan,
  userId,
  highlightReason,
  onPlanUpdated,
  onClose,
}: PricingPlansModalProps) {
  const supabase = useMemo(() => createClient(), []);
  const [billingCycle, setBillingCycle] = useState<"monthly" | "yearly">(
    "yearly"
  );
  const [checkoutPlan, setCheckoutPlan] = useState<PlanDefinition | null>(null);
  const [paymentChannel, setPaymentChannel] = useState<PaymentChannel>("QRIS");
  const [activeOrder, setActiveOrder] = useState<PaymentOrder | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successPlan, setSuccessPlan] = useState<PlanTier | null>(null);

  async function handleDowngradeFree() {
    if (submitting) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const { error: updateErr } = await supabase
        .from("teams")
        .update({ plan: "free" })
        .eq("id", teamId);
      if (updateErr) throw new Error(updateErr.message);

      await supabase.from("plan_subscriptions").insert({
        team_id: teamId,
        activated_by: userId,
        plan: "free",
        billing_cycle: billingCycle,
        amount_idr: 0,
        payment_method: "FREE",
      });

      onPlanUpdated("free");
      setSuccessPlan("free");
      setCheckoutPlan(null);
      setActiveOrder(null);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Gagal memperbarui paket workspace."
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateGatewayInvoice(targetPlan: PlanDefinition) {
    if (submitting || targetPlan.id === "free") return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const returnPath =
        typeof window !== "undefined" ? window.location.pathname : "/dashboard";
      const res = await fetch("/api/payments/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderType: "plan_subscription",
          channel: paymentChannel,
          teamId,
          targetPlan: targetPlan.id,
          billingCycle,
          returnPath,
        }),
      });
      const data = (await res.json()) as {
        order?: PaymentOrder;
        error?: string;
      };
      if (!res.ok || !data.order) {
        throw new Error(data.error || "Gagal membuat invoice pembayaran.");
      }
      setActiveOrder(data.order);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Gagal menghubungi Payment Gateway."
      );
    } finally {
      setSubmitting(false);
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
              Pilih Paket Kolaborasi Memo
            </h2>
            <p className="text-xs sm:text-sm text-[#656b81] mt-1">
              {highlightReason ||
                "Pembayaran terintegrasi Midtrans (QRIS & Virtual Account) dan Stripe Checkout."}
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

        {/* Billing Cycle Toggle */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#ecece8]">
          <div className="inline-flex items-center rounded-full bg-[#f3f3f0] p-1 border border-[#e5e5e1]">
            <button
              type="button"
              disabled={Boolean(activeOrder)}
              onClick={() => setBillingCycle("monthly")}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                billingCycle === "monthly"
                  ? "bg-white text-[#050038] shadow-2xs"
                  : "text-[#656b81] hover:text-[#1c1c1e]"
              }`}
            >
              Bulanan
            </button>
            <button
              type="button"
              disabled={Boolean(activeOrder)}
              onClick={() => setBillingCycle("yearly")}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
                billingCycle === "yearly"
                  ? "bg-white text-[#050038] shadow-2xs"
                  : "text-[#656b81] hover:text-[#1c1c1e]"
              }`}
            >
              <span>Tahunan</span>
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

        {/* Status Feedback */}
        <AnimatePresence>
          {successPlan && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              className="mt-4 p-3.5 rounded-[14px] bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-medium flex items-center justify-between gap-3"
            >
              <span className="flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  Pembayaran berhasil diverifikasi! Paket workspace{" "}
                  <strong>{teamName}</strong> kini aktif di tier{" "}
                  <strong className="uppercase">{successPlan}</strong>.
                </span>
              </span>
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold shrink-0 cursor-pointer"
              >
                Selesai
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {errorMsg && (
          <div className="mt-4 p-3 rounded-[12px] bg-rose-50 border border-rose-200 text-rose-700 text-xs">
            {errorMsg}
          </div>
        )}

        {/* Step A: 3-Column Pricing Grid | Step B: Channel Picker | Step C: Active Gateway Invoice */}
        <AnimatePresence mode="wait">
          {activeOrder && checkoutPlan ? (
            <motion.div
              key="plan-active-invoice"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="mt-5"
            >
              <PaymentInvoicePanel
                order={activeOrder}
                itemLabel={`Upgrade ${teamName} • Paket ${checkoutPlan.name} (${billingCycle === "yearly" ? "Tahunan" : "Bulanan"})`}
                onBack={() => setActiveOrder(null)}
                onPaid={(settled) => {
                  const nextTier =
                    (settled.target_plan as PlanTier) || checkoutPlan.id;
                  onPlanUpdated(nextTier);
                  setSuccessPlan(nextTier);
                  setActiveOrder(null);
                  setCheckoutPlan(null);
                }}
              />
            </motion.div>
          ) : !checkoutPlan ? (
            <motion.div
              key="plans-grid"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
              className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-4"
            >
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
                            <span className="text-xs text-[#656b81]">
                              / bulan
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#787b86] mt-0.5">
                          {plan.id === "free"
                            ? "Gratis selamanya"
                            : billingCycle === "yearly"
                              ? `Ditagih tahunan (${formatRupiah(displayPrice * 12)}/thn)`
                              : "Ditagih setiap bulan"}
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
                        <button
                          type="button"
                          disabled
                          className="w-full py-2.5 px-4 rounded-xl bg-[#f2f2f0] text-[#656b81] text-xs font-bold flex items-center justify-center gap-1.5 cursor-default"
                        >
                          <Check className="w-4 h-4 text-emerald-600" />
                          <span>Paket Aktif Saat Ini</span>
                        </button>
                      ) : plan.id === "free" ? (
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => void handleDowngradeFree()}
                          className="w-full py-2.5 px-4 rounded-xl border border-[#dcdce0] hover:bg-[#f5f5f3] text-[#1c1c1e] text-xs font-semibold transition cursor-pointer"
                        >
                          Turunkan ke Free Plan
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setSuccessPlan(null);
                            setActiveOrder(null);
                            setCheckoutPlan(plan);
                          }}
                          className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
                            isPopular
                              ? "bg-[#4262ff] hover:bg-[#3353ef] text-white shadow-xs"
                              : "bg-[#050038] hover:bg-[#151052] text-white"
                          }`}
                        >
                          <span>Pilih Paket {plan.name}</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </motion.div>
          ) : (
            <motion.div
              key="plan-checkout"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18 }}
              className="mt-5 rounded-[20px] border border-[#e5e7ef] bg-[#fafbfe] p-5 sm:p-6 space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#e5e7ef]">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#4262ff]">
                    Payment Gateway Checkout
                  </span>
                  <h3 className="text-lg font-bold text-[#050038]">
                    Upgrade {teamName} ke Paket {checkoutPlan.name}
                  </h3>
                </div>
                <div className="text-right">
                  <p className="text-xl font-extrabold text-[#050038]">
                    {formatRupiah(
                      billingCycle === "yearly"
                        ? checkoutPlan.yearlyMonthlyPriceIdr * 12
                        : checkoutPlan.monthlyPriceIdr
                    )}
                  </p>
                  <p className="text-[11px] text-[#656b81]">
                    Siklus{" "}
                    {billingCycle === "yearly"
                      ? "Tahunan (12 Bulan)"
                      : "Bulanan"}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-bold text-[#1c1c1e]">
                  Pilih Kanal Payment Gateway (Midtrans / Stripe)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {PAYMENT_CHANNELS.map((pm) => {
                    const Icon = pm.icon;
                    const active = paymentChannel === pm.id;
                    return (
                      <button
                        key={pm.id}
                        type="button"
                        onClick={() => setPaymentChannel(pm.id)}
                        className={`p-3.5 rounded-[14px] border text-left transition cursor-pointer ${
                          active
                            ? "border-[#4262ff] bg-white ring-2 ring-[#4262ff]/15"
                            : "border-[#e4e6ee] bg-white/70 hover:bg-white"
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <Icon className="w-4.5 h-4.5 text-[#4262ff]" />
                          {active && (
                            <Check className="w-4 h-4 text-[#4262ff]" />
                          )}
                        </div>
                        <p className="text-xs font-bold text-[#050038]">
                          {pm.label}
                        </p>
                        <p className="text-[11px] text-[#656b81] mt-0.5">
                          {pm.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setCheckoutPlan(null)}
                  className="px-4 py-2.5 rounded-xl border border-[#dcdce0] bg-white hover:bg-[#f5f5f3] text-xs font-semibold text-[#1c1c1e] cursor-pointer"
                >
                  ← Kembali
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleCreateGatewayInvoice(checkoutPlan)}
                  className="px-6 py-2.5 rounded-xl bg-[#4262ff] hover:bg-[#3353ef] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-2 shadow-xs cursor-pointer"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Crown className="w-4 h-4" />
                  )}
                  <span>Buat Invoice & Bayar Sekarang</span>
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </motion.div>
  );
}
