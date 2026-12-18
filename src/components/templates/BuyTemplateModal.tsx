"use client";

import { motion } from "motion/react";
import { formatRupiah } from "@/lib/plans-and-templates";
import type { MarketplaceTemplate } from "@/types/memo";
import {
  Crown,
  Database,
  Layers,
  Sparkles,
  X,
} from "lucide-react";

interface BuyTemplateModalProps {
  template: MarketplaceTemplate;
  userId: string;
  onPurchasedAndUse: (template: MarketplaceTemplate) => void;
  onOpenUpgradeBusiness: () => void;
  onClose: () => void;
}

export default function BuyTemplateModal({
  template,
  onOpenUpgradeBusiness,
  onClose,
}: BuyTemplateModalProps) {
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
        className="w-full max-w-[540px] max-h-[calc(100vh-32px)] overflow-y-auto rounded-[24px] bg-white border border-[#e6e6e2] shadow-[0_24px_64px_rgba(5,0,56,0.25)]"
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

          <div className="p-3.5 rounded-xl bg-[#f8f9fc] border border-[#dce0ea] flex items-start gap-2.5 text-xs text-[#1c1c1e]">
            <Database className="w-4 h-4 text-[#4262ff] shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-[#050038]">
                Fitur Pembayaran Sedang Dihentikan Sementara
              </p>
              <p className="text-[#656b81] mt-0.5 leading-relaxed">
                Pembelian satuan melalui payment gateway saat ini dinonaktifkan. Seluruh template berbayar terbuka otomatis apabila paket workspace diatur ke{" "}
                <code className="font-mono text-[#050038]">business</code> melalui Supabase.
              </p>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-[#fffbeb] border border-[#fde68a] flex items-center justify-between gap-3">
            <div className="text-[11px] text-[#78350f]">
              <p className="font-bold flex items-center gap-1">
                <Crown className="w-3.5 h-3.5 text-amber-600" />
                <span>Lihat Detail Paket Business</span>
              </p>
              <p className="opacity-85">
                Paket Business mencakup akses penuh ke seluruh template berbayar.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenUpgradeBusiness}
              className="px-3 py-1.5 rounded-lg bg-[#050038] hover:bg-[#19135c] text-[#ffd02f] text-[11px] font-bold shrink-0 cursor-pointer"
            >
              Lihat Paket
            </button>
          </div>

          <div className="pt-1 flex items-center justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-[#dce0ea] text-xs font-semibold text-[#1c1c1e] hover:bg-[#f5f6fa] cursor-pointer"
            >
              Tutup
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
