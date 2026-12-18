"use client";

import { useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import { createClient } from "@/lib/supabase/client";
import { formatRupiah } from "@/lib/plans-and-templates";
import type {
  CreatorPayout,
  MarketplaceTemplate,
  PaymentOrder,
} from "@/types/memo";
import {
  ArrowUpRight,
  BadgeCheck,
  Banknote,
  Building2,
  CheckCircle2,
  Clock,
  Loader2,
  Sparkles,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";

interface CreatorPayoutModalProps {
  userId: string;
  creatorName: string;
  myTemplates: MarketplaceTemplate[];
  onClose: () => void;
}

const PAYOUT_BANKS = [
  "BCA",
  "Bank Mandiri",
  "BNI",
  "BRI",
  "Bank Jago",
  "GoPay",
  "OVO",
  "DANA",
];

export default function CreatorPayoutModal({
  userId,
  creatorName,
  myTemplates,
  onClose,
}: CreatorPayoutModalProps) {
  const supabase = useMemo(() => createClient(), []);
  const [activeTab, setActiveTab] = useState<"overview" | "sales" | "payouts">(
    "overview"
  );
  const [loading, setLoading] = useState(true);
  const [salesOrders, setSalesOrders] = useState<PaymentOrder[]>([]);
  const [legacySalesGrossIdr, setLegacySalesGrossIdr] = useState(0);
  const [legacySalesCount, setLegacySalesCount] = useState(0);
  const [payouts, setPayouts] = useState<CreatorPayout[]>([]);

  // Withdrawal form
  const [bankName, setBankName] = useState("BCA");
  const [accountNumber, setAccountNumber] = useState("");
  const [accountHolder, setAccountHolder] = useState(creatorName);
  const [amountInput, setAmountInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function loadCreatorFinance() {
      const myTemplateIds = myTemplates.map((t) => t.id);

      const [ordersRes, payoutsRes, purchasesRes] = await Promise.all([
        supabase
          .from("payment_orders")
          .select("*")
          .eq("creator_id", userId)
          .eq("order_type", "template_purchase")
          .eq("status", "paid")
          .order("paid_at", { ascending: false }),
        supabase
          .from("creator_payouts")
          .select("*")
          .eq("creator_id", userId)
          .order("created_at", { ascending: false }),
        myTemplateIds.length > 0
          ? supabase
              .from("template_purchases")
              .select("*")
              .in("template_id", myTemplateIds)
              .neq("buyer_id", userId)
          : Promise.resolve({ data: [] }),
      ]);

      if (cancelled) return;

      const paidOrders = ordersRes.data ?? [];
      setSalesOrders(paidOrders);
      setPayouts(payoutsRes.data ?? []);

      // Account for any template purchases made prior to payment_orders ledger without double-counting
      const paidBuyerTemplatePairs = new Set(
        paidOrders.map((o) => `${o.template_id}:${o.buyer_id}`)
      );
      const legacyOnly = (purchasesRes.data ?? []).filter(
        (p) => !paidBuyerTemplatePairs.has(`${p.template_id}:${p.buyer_id}`)
      );
      const legacyGross = legacyOnly.reduce((sum, p) => sum + p.amount_idr, 0);
      setLegacySalesGrossIdr(legacyGross);
      setLegacySalesCount(legacyOnly.length);
      setLoading(false);
    }

    void loadCreatorFinance();
    return () => {
      cancelled = true;
    };
  }, [myTemplates, supabase, userId]);

  // Financial Metrics Calculation (90% Creator Net Revenue Share)
  const ordersGrossIdr = salesOrders.reduce(
    (acc, o) => acc + o.gross_amount_idr,
    0
  );
  const ordersNetIdr = salesOrders.reduce(
    (acc, o) => acc + o.creator_net_idr,
    0
  );
  const legacyNetIdr = Math.round(legacySalesGrossIdr * 0.9);

  const totalGrossIdr = ordersGrossIdr + legacySalesGrossIdr;
  const totalNetEarnedIdr = ordersNetIdr + legacyNetIdr;
  const totalWithdrawnOrPendingIdr = payouts
    .filter((p) => p.status !== "rejected")
    .reduce((acc, p) => acc + p.amount_idr, 0);

  const availableBalanceIdr = Math.max(
    0,
    totalNetEarnedIdr - totalWithdrawnOrPendingIdr
  );
  const totalSalesCount = salesOrders.length + legacySalesCount;
  const paidTemplatesCount = myTemplates.filter((t) => t.is_paid).length;

  async function handleRequestPayout(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setFeedback(null);

    const amount = Number(amountInput.replace(/[^0-9]/g, ""));
    if (!Number.isFinite(amount) || amount < 10000) {
      setFeedback({
        type: "err",
        text: "Nominal penarikan minimum adalah Rp 10.000.",
      });
      return;
    }
    if (amount > availableBalanceIdr) {
      setFeedback({
        type: "err",
        text: `Saldo siap tarik tidak mencukupi (tersedia ${formatRupiah(availableBalanceIdr)}).`,
      });
      return;
    }
    if (!accountNumber.trim() || !accountHolder.trim()) {
      setFeedback({
        type: "err",
        text: "Lengkapi nomor rekening/e-wallet dan nama pemilik rekening.",
      });
      return;
    }

    setSubmitting(true);
    try {
      const { data, error } = await supabase
        .from("creator_payouts")
        .insert({
          creator_id: userId,
          amount_idr: amount,
          bank_name: bankName,
          account_number: accountNumber.trim(),
          account_holder: accountHolder.trim(),
          status: "processing",
          notes: "Penarikan penghasilan penjualan template Memo Marketplace",
        })
        .select("*")
        .single();

      if (error || !data) {
        throw new Error(error?.message || "Gagal mengajukan penarikan saldo.");
      }

      setPayouts((prev) => [data, ...prev]);
      setAmountInput("");
      setFeedback({
        type: "ok",
        text: `Permintaan penarikan ${formatRupiah(amount)} ke ${bankName} (${accountNumber.trim()}) berhasil diajukan!`,
      });
      setActiveTab("payouts");
    } catch (err) {
      setFeedback({
        type: "err",
        text:
          err instanceof Error
            ? err.message
            : "Gagal mengajukan penarikan saldo.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSimulateDisbursementComplete(payout: CreatorPayout) {
    const nowIso = new Date().toISOString();
    const { data } = await supabase
      .from("creator_payouts")
      .update({
        status: "completed",
        processed_at: nowIso,
      })
      .eq("id", payout.id)
      .select("*")
      .single();

    if (data) {
      setPayouts((prev) => prev.map((p) => (p.id === data.id ? data : p)));
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#050038]/45 backdrop-blur-[3px] flex items-center justify-center p-3 sm:p-5 select-text"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 8 }}
        transition={{ type: "spring", stiffness: 450, damping: 30 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[780px] max-h-[calc(100vh-28px)] flex flex-col rounded-[24px] bg-white border border-[#e6e6e2] shadow-[0_28px_72px_rgba(5,0,56,0.25)] overflow-hidden"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#ecece8] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#050038] to-[#4262ff] text-[#ffd02f] flex items-center justify-center shadow-xs">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base sm:text-lg font-bold text-[#050038]">
                  Creator Payout & Monetization Studio
                </h3>
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10.5px] font-bold">
                  90% Revenue Share
                </span>
              </div>
              <p className="text-xs text-[#656b81]">
                Pantau penjualan template berbayar & tarik saldo penghasilan ke rekening Bank / E-Wallet.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full hover:bg-[#f2f2f0] flex items-center justify-center text-[#4a4d57] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* KPI Cards */}
        <div className="px-6 pt-5 pb-3 grid grid-cols-1 sm:grid-cols-3 gap-3 bg-[#fafbfe] border-b border-[#ecece8]">
          <div className="p-4 rounded-2xl bg-[#050038] text-white">
            <span className="text-[11px] font-semibold text-indigo-200 flex items-center gap-1.5">
              <Banknote className="w-3.5 h-3.5 text-[#ffd02f]" />
              Saldo Siap Tarik
            </span>
            <p className="text-xl font-extrabold text-[#ffd02f] mt-1">
              {loading ? "..." : formatRupiah(availableBalanceIdr)}
            </p>
            <p className="text-[10.5px] text-indigo-200 mt-1">
              Sudah ditarik: {formatRupiah(totalWithdrawnOrPendingIdr)}
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-white border border-[#e3e6f0]">
            <span className="text-[11px] font-semibold text-[#656b81] flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
              Total Penghasilan Bersih (90%)
            </span>
            <p className="text-xl font-extrabold text-[#050038] mt-1">
              {loading ? "..." : formatRupiah(totalNetEarnedIdr)}
            </p>
            <p className="text-[10.5px] text-[#787b86] mt-1">
              Omzet kotor: {formatRupiah(totalGrossIdr)}
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-white border border-[#e3e6f0]">
            <span className="text-[11px] font-semibold text-[#656b81] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#4262ff]" />
              Penjualan Template
            </span>
            <p className="text-xl font-extrabold text-[#050038] mt-1">
              {loading ? "..." : `${totalSalesCount} Lisensi`}
            </p>
            <p className="text-[10.5px] text-[#787b86] mt-1">
              {paidTemplatesCount} template berbayar aktif dari {myTemplates.length} template
            </p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="px-6 pt-3 border-b border-[#ecece8] flex items-center gap-2 text-xs font-bold">
          {(
            [
              ["overview", "Tarik Saldo (Payout)"],
              ["sales", `Riwayat Penjualan (${salesOrders.length})`],
              ["payouts", `Riwayat Penarikan (${payouts.length})`],
            ] as const
          ).map(([tabKey, label]) => (
            <button
              key={tabKey}
              type="button"
              onClick={() => setActiveTab(tabKey)}
              className={`px-3.5 py-2 border-b-2 transition cursor-pointer ${
                activeTab === tabKey
                  ? "border-[#4262ff] text-[#4262ff]"
                  : "border-transparent text-[#656b81] hover:text-[#050038]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Body Content */}
        <div className="p-6 overflow-y-auto flex-1 space-y-4">
          {feedback && (
            <div
              className={`p-3 rounded-xl border text-xs font-medium ${
                feedback.type === "ok"
                  ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                  : "bg-rose-50 border-rose-200 text-rose-700"
              }`}
            >
              {feedback.text}
            </div>
          )}

          {activeTab === "overview" && (
            <form onSubmit={handleRequestPayout} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-[#050038] mb-1">
                    Bank / E-Wallet Tujuan
                  </label>
                  <select
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#dce0ea] bg-white text-xs font-semibold text-[#050038] focus:outline-none focus:border-[#4262ff]"
                  >
                    {PAYOUT_BANKS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#050038] mb-1">
                    Nomor Rekening / No. E-Wallet
                  </label>
                  <input
                    type="text"
                    required
                    value={accountNumber}
                    onChange={(e) => setAccountNumber(e.target.value)}
                    placeholder="Contoh: 5240981234"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#dce0ea] text-xs text-[#050038] focus:outline-none focus:border-[#4262ff]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-[#050038] mb-1">
                    Nama Pemilik Rekening
                  </label>
                  <input
                    type="text"
                    required
                    value={accountHolder}
                    onChange={(e) => setAccountHolder(e.target.value)}
                    placeholder="Sesuai buku tabungan"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#dce0ea] text-xs text-[#050038] focus:outline-none focus:border-[#4262ff]"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-[#050038]">
                      Nominal Penarikan (IDR)
                    </label>
                    {availableBalanceIdr >= 10000 && (
                      <button
                        type="button"
                        onClick={() =>
                          setAmountInput(String(availableBalanceIdr))
                        }
                        className="text-[11px] font-bold text-[#4262ff] hover:underline cursor-pointer"
                      >
                        Tarik Semua ({formatRupiah(availableBalanceIdr)})
                      </button>
                    )}
                  </div>
                  <input
                    type="number"
                    min={10000}
                    step={1000}
                    required
                    value={amountInput}
                    onChange={(e) => setAmountInput(e.target.value)}
                    placeholder="Min. 10000"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#dce0ea] text-xs font-bold text-[#050038] focus:outline-none focus:border-[#4262ff]"
                  />
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#f6f7fb] border border-[#e3e6f0] text-[11px] text-[#656b81] flex items-start gap-2.5">
                <Building2 className="w-4 h-4 text-[#4262ff] shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-[#050038]">
                    Ketentuan Pencairan Dana Kreator Memo
                  </p>
                  <p className="mt-0.5">
                    Setiap pembelian template berbayar langsung menambah 90% harga jual ke saldo Anda (10% biaya gateway & layanan marketplace). Pencairan minimum Rp 10.000 tanpa biaya admin tambahan.
                  </p>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={submitting || availableBalanceIdr < 10000}
                  className="px-5 py-2.5 rounded-xl bg-[#4262ff] hover:bg-[#3353ef] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-2 shadow-xs cursor-pointer"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <ArrowUpRight className="w-4 h-4" />
                  )}
                  <span>Ajukan Penarikan Saldo</span>
                </button>
              </div>
            </form>
          )}

          {activeTab === "sales" && (
            <div className="space-y-2.5">
              {salesOrders.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#656b81]">
                  Belum ada transaksi penjualan template via Payment Gateway. Publikasikan template berbayar dari board Anda untuk mulai menerima penghasilan!
                </div>
              ) : (
                salesOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="p-3.5 rounded-2xl border border-[#e5e8f2] bg-[#fafbfe] flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-[#050038]">
                          {ord.template_title || "Template Berbayar"}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-[#eef2ff] text-[#4262ff] text-[10px] font-bold">
                          {ord.payment_channel}
                        </span>
                      </div>
                      <p className="text-[11px] font-mono text-[#656b81] mt-0.5">
                        {ord.order_code} •{" "}
                        {new Date(
                          ord.paid_at || ord.created_at
                        ).toLocaleString("id-ID")}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-extrabold text-emerald-700">
                        +{formatRupiah(ord.creator_net_idr)}
                      </p>
                      <p className="text-[10.5px] text-[#787b86]">
                        Harga jual {formatRupiah(ord.gross_amount_idr)} (Fee{" "}
                        {formatRupiah(ord.platform_fee_idr)})
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === "payouts" && (
            <div className="space-y-2.5">
              {payouts.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#656b81]">
                  Belum ada riwayat penarikan dana.
                </div>
              ) : (
                payouts.map((po) => (
                  <div
                    key={po.id}
                    className="p-3.5 rounded-2xl border border-[#e5e8f2] bg-white flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-[#050038]">
                          {po.bank_name} • {po.account_number}
                        </span>
                        <span className="text-[#656b81]">
                          a.n. {po.account_holder}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#787b86] mt-0.5">
                        Diajukan{" "}
                        {new Date(po.created_at).toLocaleString("id-ID")}
                      </p>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <span className="text-sm font-extrabold text-[#050038]">
                        {formatRupiah(po.amount_idr)}
                      </span>
                      {po.status === "completed" ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Selesai Ditransfer
                        </span>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold">
                            <Clock className="w-3.5 h-3.5" />
                            Diproses
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              void handleSimulateDisbursementComplete(po)
                            }
                            title="Simulasikan pencairan selesai (Test Mode)"
                            className="px-2 py-1 rounded-lg bg-[#eef2ff] hover:bg-[#dfe6ff] text-[#4262ff] text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <BadgeCheck className="w-3.5 h-3.5" />
                            <span>Konfirmasi Cair</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}
