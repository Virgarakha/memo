"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { formatRupiah } from "@/lib/plans-and-templates";
import PaymentInvoicePanel from "@/components/payments/PaymentInvoicePanel";
import type { PaymentChannel } from "@/lib/payment-gateway";
import type { MarketplaceTemplate, PaymentOrder } from "@/types/memo";
import {
  ArrowRight,
  Check,
  CreditCard,
  Crown,
  Globe,
  Layers,
  Loader2,
  QrCode,
  Sparkles,
  Wallet,
  X,
} from "lucide-react";

interface BuyTemplateModalProps {
  template: MarketplaceTemplate;
  userId: string;
  onPurchasedAndUse: (template: MarketplaceTemplate) => void;
  onOpenUpgradeBusiness: () => void;
  onClose: () => void;
}

const CHANNELS: Array<{
  id: PaymentChannel;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "QRIS", label: "QRIS", icon: QrCode },
  { id: "BCA_VA", label: "BCA VA", icon: Wallet },
  { id: "MANDIRI_VA", label: "Mandiri VA", icon: CreditCard },
  { id: "STRIPE", label: "Stripe Card", icon: Globe },
];

export default function BuyTemplateModal({
  template,
  onPurchasedAndUse,
  onOpenUpgradeBusiness,
  onClose,
}: BuyTemplateModalProps) {
  const [paymentChannel, setPaymentChannel] = useState<PaymentChannel>("QRIS");
  const [activeOrder, setActiveOrder] = useState<PaymentOrder | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleCreateTemplateOrder() {
    if (busy) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const returnPath =
        typeof window !== "undefined" ? window.location.pathname : "/dashboard";
      const res = await fetch("/api/payments/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderType: "template_purchase",
          channel: paymentChannel,
          templateId: template.id,
          returnPath,
        }),
      });
      const data = (await res.json()) as {
        order?: PaymentOrder;
        error?: string;
      };
      if (!res.ok || !data.order) {
        throw new Error(data.error || "Gagal membuat invoice template.");
      }
      setActiveOrder(data.order);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Gagal memproses checkout template."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
      onPointerDown={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) onClose();
      }}
      onWheel={(e) => e.stopPropagation()}
      className="fixed inset-0 z-50 bg-[#050038]/45 backdrop-blur-[3px] flex items-center justify-center p-4 select-text"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 8 }}
        transition={{ type: "spring", stiffness: 450, damping: 30 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[580px] max-h-[calc(100vh-32px)] overflow-y-auto rounded-[24px] bg-white border border-[#e6e6e2] shadow-[0_24px_64px_rgba(5,0,56,0.25)]"
      >
        {/* Template Cover Thumbnail */}
        <div
          style={{ backgroundColor: template.thumbnail_accent || "#f4f5f8" }}
          className="relative h-44 w-full border-b border-[#ecece8] flex items-center justify-center overflow-hidden rounded-t-[24px]"
        >
          {template.thumbnail_url ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={template.thumbnail_url}
              alt={template.title}
              className="w-full h-full object-cover"
            />
          ) : (
            <Sparkles className="w-10 h-10 text-[#4262ff]/40" />
          )}

          <button
            type="button"
            onClick={onClose}
            className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/90 hover:bg-white text-[#1c1c1e] flex items-center justify-center shadow-xs cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <span className="absolute bottom-3 right-3 px-3 py-1 rounded-full bg-[#050038]/90 text-[#ffd02f] text-xs font-extrabold shadow-xs">
            {formatRupiah(template.price_idr)}
          </span>
        </div>

        <div className="p-5 sm:p-6 space-y-4">
          <div>
            <div className="flex items-center gap-2 text-[11px] font-semibold text-[#656b81]">
              <span className="px-2 py-0.5 rounded bg-[#eef2ff] text-[#4262ff]">
                {template.category}
              </span>
              <span>•</span>
              <span>oleh {template.creator_name}</span>
              <span>•</span>
              <span className="inline-flex items-center gap-1">
                <Layers className="w-3 h-3" />
                {template.widget_count} komponen
              </span>
            </div>
            <h3 className="text-lg font-bold text-[#050038] mt-1.5">
              {template.title}
            </h3>
            {template.description && (
              <p className="text-xs text-[#656b81] mt-1 leading-relaxed">
                {template.description}
              </p>
            )}
          </div>

          {errorMsg && (
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
              {errorMsg}
            </div>
          )}

          {activeOrder ? (
            <PaymentInvoicePanel
              order={activeOrder}
              itemLabel={`Lisensi Template: ${template.title}`}
              onBack={() => setActiveOrder(null)}
              onPaid={() => {
                onPurchasedAndUse(template);
              }}
            />
          ) : (
            <>
              <div className="space-y-1.5">
                <p className="text-xs font-bold text-[#050038]">
                  Pilih Kanal Payment Gateway (90% langsung ke kreator {template.creator_name})
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {CHANNELS.map((m) => {
                    const Icon = m.icon;
                    const active = paymentChannel === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setPaymentChannel(m.id)}
                        className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                          active
                            ? "border-[#4262ff] bg-[#eef2ff]/50"
                            : "border-[#e4e6ee] hover:bg-[#f8f9fb]"
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <Icon className="w-4 h-4 text-[#4262ff]" />
                          {active && (
                            <Check className="w-3.5 h-3.5 text-[#4262ff]" />
                          )}
                        </div>
                        <p className="text-[11px] font-bold text-[#050038]">
                          {m.label}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* All-Access Business Plan Upsell */}
              <div className="p-3 rounded-xl bg-[#fffbeb] border border-[#fde68a] flex items-center justify-between gap-3">
                <div className="text-[11px] text-[#78350f]">
                  <p className="font-bold flex items-center gap-1">
                    <Crown className="w-3.5 h-3.5 text-amber-600" />
                    Ingin buka semua template berbayar tanpa beli satuan?
                  </p>
                  <p className="opacity-85">
                    Paket Business sudah termasuk akses penuh ke seluruh template premium.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenUpgradeBusiness}
                  className="px-3 py-1.5 rounded-lg bg-[#050038] hover:bg-[#19135c] text-[#ffd02f] text-[11px] font-bold shrink-0 cursor-pointer"
                >
                  Upgrade
                </button>
              </div>

              <div className="pt-1 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl border border-[#dce0ea] text-xs font-semibold text-[#1c1c1e] hover:bg-[#f5f6fa] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleCreateTemplateOrder()}
                  className="px-5 py-2.5 rounded-xl bg-[#4262ff] hover:bg-[#3353ef] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
                >
                  {busy ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <ArrowRight className="w-4 h-4" />
                  )}
                  <span>Lanjut Bayar {formatRupiah(template.price_idr)}</span>
                </button>
              </div>
            </>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}
