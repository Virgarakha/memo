"use client";

import { useEffect, useMemo, useState } from "react";
import { copyTextSafe } from "@/lib/id";
import { formatRupiah } from "@/lib/plans-and-templates";
import type { PaymentOrder } from "@/types/memo";
import {
  Check,
  Copy,
  CreditCard,
  ExternalLink,
  Info,
  Loader2,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Terminal,
  Wallet,
  Zap,
} from "lucide-react";

interface PaymentInvoicePanelProps {
  order: PaymentOrder;
  itemLabel: string;
  onPaid: (settledOrder: PaymentOrder) => void;
  onBack: () => void;
}

/**
 * Generates a deterministic 25x25 QR-style matrix SVG from `qrString`
 * with standard 7x7 finder patterns in 3 corners.
 */
function buildQrMatrix(seed: string): boolean[][] {
  const size = 25;
  const grid: boolean[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => false)
  );

  function drawFinder(r0: number, c0: number) {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
        const isInner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        grid[r0 + r][c0 + c] = isBorder || isInner;
      }
    }
  }

  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inTopLeft = r < 8 && c < 8;
      const inTopRight = r < 8 && c >= size - 8;
      const inBottomLeft = r >= size - 8 && c < 8;
      const inCenterLogo = r >= 10 && r <= 14 && c >= 10 && c <= 14;
      if (inTopLeft || inTopRight || inBottomLeft || inCenterLogo) continue;

      hash ^= (r * 31 + c * 17) & 0xff;
      hash = Math.imul(hash, 16777619);
      grid[r][c] = (hash >>> 3) % 2 === 0;
    }
  }

  return grid;
}

export default function PaymentInvoicePanel({
  order,
  itemLabel,
  onPaid,
  onBack,
}: PaymentInvoicePanelProps) {
  const [verifying, setVerifying] = useState(false);
  const [copiedVa, setCopiedVa] = useState(false);
  const [copiedWebhook, setCopiedWebhook] = useState(false);
  const [showSetupHint, setShowSetupHint] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const qrMatrix = useMemo(
    () => buildQrMatrix(order.qr_string || order.order_code),
    [order.order_code, order.qr_string]
  );

  // Automatic background status polling when a live Midtrans/Stripe session is active
  useEffect(() => {
    if (order.gateway === "sandbox" || order.status === "paid") return;
    let cancelled = false;
    const interval = window.setInterval(async () => {
      try {
        const res = await fetch("/api/payments/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderId: order.id }),
        });
        const data = (await res.json()) as {
          paid?: boolean;
          order?: PaymentOrder;
        };
        if (!cancelled && data.paid && data.order) {
          onPaid(data.order);
        }
      } catch {
        // Ignore transient polling errors
      }
    }, 4500);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [onPaid, order.gateway, order.id, order.status]);

  async function handleVerifyPayment(simulateSandbox = false) {
    if (verifying) return;
    setVerifying(true);
    setStatusNote(null);
    try {
      const res = await fetch("/api/payments/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: order.id,
          simulateSandboxWebhook: simulateSandbox,
        }),
      });
      const data = (await res.json()) as {
        paid?: boolean;
        order?: PaymentOrder;
        gatewayStatus?: string;
        error?: string;
      };
      if (!res.ok) {
        setStatusNote(data.error || "Gagal memverifikasi pembayaran.");
      } else if (data.paid && data.order) {
        onPaid(data.order);
        return;
      } else {
        setStatusNote(
          `Status gateway saat ini: ${(data.gatewayStatus || "pending").toUpperCase()} — selesaikan pembayaran terlebih dahulu.`
        );
      }
    } catch (err) {
      setStatusNote(
        err instanceof Error ? err.message : "Gagal memeriksa pembayaran."
      );
    } finally {
      setVerifying(false);
    }
  }

  function handleCopyVa() {
    if (!order.va_number) return;
    void copyTextSafe(order.va_number);
    setCopiedVa(true);
    window.setTimeout(() => setCopiedVa(false), 1800);
  }

  function handleCopyWebhookUrl() {
    const origin =
      typeof window !== "undefined" ? window.location.origin : "";
    const path =
      order.gateway === "stripe" || order.payment_channel === "STRIPE"
        ? "/api/payments/webhook/stripe"
        : order.gateway === "midtrans"
          ? "/api/payments/webhook/midtrans"
          : "/api/payments/webhook/xendit";
    void copyTextSafe(`${origin}${path}`);
    setCopiedWebhook(true);
    window.setTimeout(() => setCopiedWebhook(false), 1800);
  }

  const isLiveGateway =
    order.gateway === "xendit" ||
    order.gateway === "midtrans" ||
    order.gateway === "stripe";

  const gatewayDisplayName =
    order.gateway === "xendit"
      ? "Xendit"
      : order.gateway === "stripe"
        ? "Stripe"
        : order.gateway === "midtrans"
          ? "Midtrans"
          : "Xendit Sandbox";

  return (
    <div className="rounded-[20px] border border-[#dfe3ef] bg-[#fafbfe] p-5 space-y-4">
      {/* Top Invoice Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-3.5 border-b border-[#e5e8f2]">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded-full bg-[#e6f4ff] text-[#0070ba] text-[10.5px] font-bold uppercase inline-flex items-center gap-1">
              <Zap className="w-3 h-3" />
              <span>{order.payment_channel.replace(/_/g, " ")}</span>
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold ${
                isLiveGateway
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-amber-100 text-amber-800"
              }`}
            >
              {order.gateway === "xendit"
                ? "Xendit Invoice API"
                : order.gateway === "midtrans"
                  ? "Midtrans Snap API"
                  : order.gateway === "stripe"
                    ? "Stripe Checkout API"
                    : "Xendit Sandbox Mode"}
            </span>
          </div>
          <h4 className="text-sm font-bold text-[#050038] mt-1.5">
            {itemLabel}
          </h4>
          <p className="text-[11px] font-mono text-[#656b81] mt-0.5">
            Invoice: {order.order_code}
          </p>
        </div>

        <div className="text-right">
          <span className="text-[10.5px] uppercase tracking-wider font-semibold text-[#656b81]">
            Total Tagihan
          </span>
          <p className="text-xl font-extrabold text-[#050038]">
            {formatRupiah(order.gross_amount_idr)}
          </p>
        </div>
      </div>

      {/* Hosted Redirect CTA when Live Xendit / Midtrans / Stripe URL is generated */}
      {order.checkout_url && (
        <div className="p-4 rounded-2xl bg-white border-2 border-[#0070ba] flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="text-xs">
            <p className="font-bold text-[#050038]">
              Invoice Resmi {gatewayDisplayName} Siap Dibayar
            </p>
            <p className="text-[#656b81] mt-0.5">
              Klik tombol di samping untuk membuka halaman pembayaran {gatewayDisplayName}. Paket otomatis aktif begitu pembayaran terkonfirmasi.
            </p>
          </div>
          <a
            href={order.checkout_url}
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2.5 rounded-xl bg-[#0070ba] hover:bg-[#005ea0] text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0 shadow-xs"
          >
            <span>Bayar di {gatewayDisplayName}</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      )}

      {/* Channel-Specific Payment Instrument (QRIS SVG, Virtual Account, E-Wallet, or Card) */}
      {(order.payment_channel === "QRIS" ||
        (order.payment_channel === "XENDIT_INVOICE" && !order.checkout_url)) && (
        <div className="p-4 rounded-2xl bg-white border border-[#e5e8f2] flex flex-col sm:flex-row items-center gap-4">
          <div className="p-3 rounded-2xl bg-white border-2 border-[#050038] shadow-xs shrink-0">
            <svg
              width="144"
              height="144"
              viewBox="0 0 25 25"
              className="block"
              aria-label="QRIS Payment Code"
            >
              <rect width="25" height="25" fill="#ffffff" />
              {qrMatrix.map((row, rIdx) =>
                row.map((filled, cIdx) =>
                  filled ? (
                    <rect
                      key={`${rIdx}-${cIdx}`}
                      x={cIdx}
                      y={rIdx}
                      width="1"
                      height="1"
                      fill="#050038"
                    />
                  ) : null
                )
              )}
              <rect
                x="10"
                y="10"
                width="5"
                height="5"
                rx="1"
                fill="#ffd02f"
                stroke="#050038"
                strokeWidth="0.4"
              />
              <text
                x="12.5"
                y="13.6"
                textAnchor="middle"
                fontSize="3.1"
                fontWeight="bold"
                fill="#050038"
              >
                M
              </text>
            </svg>
          </div>

          <div className="space-y-1.5 text-xs">
            <div className="inline-flex items-center gap-1.5 font-bold text-[#050038]">
              <QrCode className="w-4 h-4 text-[#4262ff]" />
              <span>QRIS Nasional — MEMO INNOVATION WORKSPACE</span>
            </div>
            <p className="text-[#656b81] leading-relaxed">
              Pindai kode QR menggunakan aplikasi <strong>GoPay, OVO, DANA, ShopeePay, BCA Mobile, Livin&apos; Mandiri</strong>, atau mobile banking apa pun yang mendukung QRIS.
            </p>
            <p className="text-[11px] font-mono text-[#787b86]">
              NMID: ID1026009143881 • Nominal otomatis {formatRupiah(order.gross_amount_idr)}
            </p>
          </div>
        </div>
      )}

      {(order.payment_channel === "BCA_VA" ||
        order.payment_channel === "MANDIRI_VA") &&
        order.va_number && (
          <div className="p-4 rounded-2xl bg-white border border-[#e5e8f2] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#050038] flex items-center gap-1.5">
                <Wallet className="w-4 h-4 text-[#4262ff]" />
                <span>
                  {order.payment_channel === "BCA_VA"
                    ? "BCA Virtual Account"
                    : "Mandiri / ATM Bersama Virtual Account"}
                </span>
              </span>
              <span className="text-[11px] font-semibold text-emerald-700">
                Verifikasi Otomatis
              </span>
            </div>
            <div className="p-3 rounded-xl bg-[#f4f6fb] border border-[#dfe3ef] flex items-center justify-between gap-2">
              <span className="font-mono text-base sm:text-lg font-extrabold tracking-wider text-[#050038]">
                {order.va_number}
              </span>
              <button
                type="button"
                onClick={handleCopyVa}
                className="px-3 py-1.5 rounded-lg bg-white hover:bg-[#eef2ff] border border-[#d6dceb] text-xs font-bold text-[#4262ff] inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copiedVa ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Salin VA</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}

      {!order.checkout_url &&
        (order.payment_channel === "EWALLET" ||
          order.payment_channel === "CARD") && (
          <div className="p-4 rounded-2xl bg-white border border-[#e5e8f2] flex items-center gap-3.5 text-xs">
            <div className="w-10 h-10 rounded-xl bg-[#e6f4ff] text-[#0070ba] flex items-center justify-center shrink-0">
              {order.payment_channel === "EWALLET" ? (
                <Smartphone className="w-5 h-5" />
              ) : (
                <CreditCard className="w-5 h-5" />
              )}
            </div>
            <div>
              <p className="font-bold text-[#050038]">
                {order.payment_channel === "EWALLET"
                  ? "Xendit E-Wallet Checkout (OVO, DANA, ShopeePay, LinkAja)"
                  : "Xendit Credit / Debit Card (3D Secure Visa, Mastercard, JCB)"}
              </p>
              <p className="text-[#656b81] mt-0.5">
                {isLiveGateway
                  ? "Selesaikan otorisasi pembayaran pada jendela Xendit Checkout."
                  : "Mode Sandbox Xendit aktif — gunakan tombol simulasi webhook di bawah atau tambahkan XENDIT_SECRET_KEY di .env.local untuk redirect Xendit asli."}
              </p>
            </div>
          </div>
        )}

      {/* Creator Revenue Split Info on Template Purchases */}
      {order.order_type === "template_purchase" && order.creator_net_idr > 0 && (
        <div className="px-3.5 py-2.5 rounded-xl bg-emerald-50/80 border border-emerald-200/80 flex items-center justify-between text-[11px] text-emerald-900">
          <span className="flex items-center gap-1.5 font-medium">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              <strong>90% Revenue Share</strong> ({formatRupiah(order.creator_net_idr)}) otomatis diteruskan ke Saldo Payout Kreator.
            </span>
          </span>
        </div>
      )}

      {statusNote && (
        <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
          {statusNote}
        </div>
      )}

      {/* Sandbox / Live Production Xendit Setup Helper */}
      {!isLiveGateway && (
        <div className="rounded-xl border border-[#e3e6f0] bg-white p-3 text-[11px] space-y-2">
          <button
            type="button"
            onClick={() => setShowSetupHint((v) => !v)}
            className="w-full flex items-center justify-between text-left font-semibold text-[#4a4d57] cursor-pointer"
          >
            <span className="flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5 text-[#0070ba]" />
              <span>
                Mode Sandbox Xendit — Klik untuk panduan API Key Xendit Live / Test (<code className="font-mono">xnd_...</code>)
              </span>
            </span>
            <span className="text-[#0070ba]">{showSetupHint ? "Tutup" : "Lihat"}</span>
          </button>

          {showSetupHint && (
            <div className="pt-2 border-t border-[#eef0f6] space-y-1.5 text-[#656b81]">
              <p>
                Tambahkan API Key Xendit Anda di <code className="text-[#050038] font-mono">.env.local</code> untuk otomatis membuka halaman pembayaran resmi Xendit (<code className="font-mono">checkout.xendit.co</code>):
              </p>
              <div className="p-2.5 rounded-lg bg-[#050038] text-slate-100 font-mono text-[10.5px] space-y-0.5 overflow-x-auto">
                <div>XENDIT_SECRET_KEY=xnd_development_xxxx</div>
                <div>XENDIT_WEBHOOK_VERIFICATION_TOKEN=xxxx</div>
                <div>SUPABASE_SERVICE_ROLE_KEY=eyJxxxx</div>
              </div>
              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="flex items-center gap-1 font-mono text-[10.5px] truncate">
                  <Terminal className="w-3 h-3 shrink-0" />
                  Xendit Callback URL:{" "}
                  {order.gateway === "stripe" ||
                  order.payment_channel === "STRIPE"
                    ? "/api/payments/webhook/stripe"
                    : order.gateway === "midtrans"
                      ? "/api/payments/webhook/midtrans"
                      : "/api/payments/webhook/xendit"}
                </span>
                <button
                  type="button"
                  onClick={handleCopyWebhookUrl}
                  className="px-2 py-0.5 rounded bg-[#eef2ff] text-[#4262ff] font-semibold shrink-0 cursor-pointer"
                >
                  {copiedWebhook ? "Tersalin ✓" : "Copy URL"}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Action Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <button
          type="button"
          onClick={onBack}
          className="px-3.5 py-2 rounded-xl border border-[#dce0ea] bg-white hover:bg-[#f5f6fa] text-xs font-semibold text-[#1c1c1e] cursor-pointer"
        >
          ← Ganti Metode
        </button>

        <div className="flex items-center gap-2">
          {isLiveGateway ? (
            <button
              type="button"
              disabled={verifying}
              onClick={() => void handleVerifyPayment(false)}
              className="px-5 py-2.5 rounded-xl bg-[#050038] hover:bg-[#151052] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              {verifying ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" />
              )}
              <span>Cek Status Pembayaran</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={verifying}
              onClick={() => void handleVerifyPayment(true)}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-2 shadow-xs cursor-pointer"
            >
              {verifying ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Check className="w-4 h-4" />
              )}
              <span>Simulasikan Webhook Lunas & Aktifkan</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
