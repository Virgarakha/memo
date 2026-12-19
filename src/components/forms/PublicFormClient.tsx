"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { createClient } from "@/lib/supabase/client";
import MiroBrandLogo from "@/components/brand/MiroBrandLogo";
import type { FormFieldDef } from "@/types/memo";
import { CheckCircle2, Loader2, Send, Star } from "lucide-react";

interface PublicFormClientProps {
  formId: string;
  title: string;
  description: string;
  targetKind: "sticky" | "kanban" | "table";
  defaultStickyColor: string;
  fields: FormFieldDef[];
}

const STICKY_COLORS = [
  { hex: "#fff394", name: "Yellow" },
  { hex: "#c6f6d5", name: "Mint" },
  { hex: "#dbeafe", name: "Sky" },
  { hex: "#fce7f3", name: "Pink" },
  { hex: "#ede9fe", name: "Lavender" },
  { hex: "#ffedd5", name: "Peach" },
];

export default function PublicFormClient({
  formId,
  title,
  description,
  targetKind,
  defaultStickyColor,
  fields,
}: PublicFormClientProps) {
  const supabase = useMemo(() => createClient(), []);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitterName, setSubmitterName] = useState("");
  const [stickyColor, setStickyColor] = useState(defaultStickyColor);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setErrorMsg(null);

    try {
      const payload: Record<string, string> = {
        ...answers,
        __color: stickyColor,
      };
      const { data, error } = await supabase.rpc("submit_public_board_form", {
        p_form_id: formId,
        p_answers: payload,
        p_submitter_name: submitterName.trim() || "Form Visitor",
      });

      if (error) {
        throw new Error(error.message);
      }
      const result = data as { ok?: boolean; error?: string } | null;
      if (!result?.ok) {
        throw new Error(result?.error || "Could not submit form.");
      }

      setSubmitted(true);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to submit response."
      );
    } finally {
      setSubmitting(false);
    }
  }

  function handleReset() {
    setAnswers({});
    setSubmitted(false);
    setErrorMsg(null);
  }

  return (
    <div className="min-h-dvh bg-[#f7f7f4] text-[#1c1c1e] flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-[540px] space-y-5">
        {/* Brand Header */}
        <div className="flex items-center justify-between">
          <Link href="/" className="inline-flex items-center gap-2">
            <MiroBrandLogo size="sm" showWordmark />
          </Link>
          <span className="px-2.5 py-1 rounded-full bg-white border border-[#e4e4e0] text-[11px] font-medium text-[#656871]">
            Live → {targetKind === "sticky" ? "Sticky Note" : targetKind === "kanban" ? "Kanban Card" : "Table Row"}
          </span>
        </div>

        {/* Form Card */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22 }}
          className="rounded-[18px] bg-white border border-[#e4e4e0] shadow-[0_12px_40px_rgba(15,23,42,0.06)] overflow-hidden"
        >
          <div className="h-1.5 bg-gradient-to-r from-[#2dd4bf] via-[#3b82f6] to-[#4262ff]" />

          {submitted ? (
            <div className="p-8 sm:p-10 text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h1 className="text-xl font-bold text-[#1c1c1e]">
                  Submitted to board!
                </h1>
                <p className="text-sm text-[#656871]">
                  Your response is now live on the Memo workspace.
                </p>
              </div>
              <button
                type="button"
                onClick={handleReset}
                className="h-10 px-5 rounded-[10px] bg-[#1c1c1e] hover:bg-black text-white text-sm font-semibold cursor-pointer"
              >
                Submit another response
              </button>
            </div>
          ) : (
            <form onSubmit={(e) => void handleSubmit(e)} className="p-6 sm:p-8 space-y-5">
              <div className="space-y-1.5">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#1c1c1e]">
                  {title}
                </h1>
                {description && (
                  <p className="text-sm text-[#656871] leading-relaxed">
                    {description}
                  </p>
                )}
              </div>

              {errorMsg && (
                <div className="p-3 rounded-[10px] bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                  {errorMsg}
                </div>
              )}

              <div className="space-y-4">
                {fields.map((field) => {
                  const val = answers[field.id] ?? "";
                  return (
                    <div key={field.id} className="space-y-1.5">
                      <label className="block text-[13px] font-semibold text-[#1c1c1e]">
                        {field.label}
                        {field.required && (
                          <span className="text-rose-500 ml-1">*</span>
                        )}
                      </label>

                      {field.type === "long_text" ? (
                        <textarea
                          rows={3}
                          required={field.required}
                          value={val}
                          onChange={(e) =>
                            setAnswers((prev) => ({
                              ...prev,
                              [field.id]: e.target.value,
                            }))
                          }
                          placeholder={field.placeholder || "Type your answer..."}
                          className="w-full p-3 rounded-[10px] border border-[#dcdcd8] bg-[#fcfcfb] focus:bg-white text-sm text-[#1c1c1e] focus:outline-none focus:border-[#4262ff]"
                        />
                      ) : field.type === "select" ? (
                        <div className="flex flex-wrap gap-2">
                          {(field.options ?? []).map((opt) => {
                            const active = val === opt;
                            return (
                              <button
                                key={opt}
                                type="button"
                                onClick={() =>
                                  setAnswers((prev) => ({
                                    ...prev,
                                    [field.id]: opt,
                                  }))
                                }
                                className={`px-3.5 py-2 rounded-[9px] text-xs font-semibold border transition cursor-pointer ${
                                  active
                                    ? "bg-[#4262ff] border-[#4262ff] text-white shadow-xs"
                                    : "bg-white border-[#dcdcd8] text-[#1c1c1e] hover:border-[#4262ff]"
                                }`}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                      ) : field.type === "rating" ? (
                        <div className="flex items-center gap-1.5">
                          {[1, 2, 3, 4, 5].map((star) => {
                            const filled = Number(val || 0) >= star;
                            return (
                              <button
                                key={star}
                                type="button"
                                onClick={() =>
                                  setAnswers((prev) => ({
                                    ...prev,
                                    [field.id]: `${star}/5`,
                                  }))
                                }
                                className={`w-10 h-10 rounded-[10px] border flex items-center justify-center transition cursor-pointer ${
                                  filled
                                    ? "bg-amber-50 border-amber-400 text-amber-500"
                                    : "bg-white border-[#dcdcd8] text-[#c7c7cc] hover:border-amber-300"
                                }`}
                              >
                                <Star
                                  className="w-5 h-5"
                                  fill={filled ? "currentColor" : "none"}
                                />
                              </button>
                            );
                          })}
                          {val && (
                            <span className="ml-2 text-xs font-semibold text-[#656871]">
                              {val}
                            </span>
                          )}
                        </div>
                      ) : (
                        <input
                          type={field.type === "email" ? "email" : "text"}
                          required={field.required}
                          value={val}
                          onChange={(e) =>
                            setAnswers((prev) => ({
                              ...prev,
                              [field.id]: e.target.value,
                            }))
                          }
                          placeholder={field.placeholder || "Type your answer..."}
                          className="w-full h-10 px-3 rounded-[10px] border border-[#dcdcd8] bg-[#fcfcfb] focus:bg-white text-sm text-[#1c1c1e] focus:outline-none focus:border-[#4262ff]"
                        />
                      )}
                    </div>
                  );
                })}

                <div className="pt-2 border-t border-[#ecece9] grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#656871] mb-1">
                      Your Name (optional)
                    </label>
                    <input
                      type="text"
                      value={submitterName}
                      onChange={(e) => setSubmitterName(e.target.value)}
                      placeholder="Anonymous"
                      className="w-full h-9 px-3 rounded-[8px] border border-[#dcdcd8] text-xs text-[#1c1c1e] focus:outline-none focus:border-[#4262ff]"
                    />
                  </div>

                  {targetKind === "sticky" && (
                    <div>
                      <label className="block text-xs font-medium text-[#656871] mb-1">
                        Sticky Note Color
                      </label>
                      <div className="flex items-center gap-1.5 h-9">
                        {STICKY_COLORS.map((c) => (
                          <button
                            key={c.hex}
                            type="button"
                            title={c.name}
                            onClick={() => setStickyColor(c.hex)}
                            style={{ backgroundColor: c.hex }}
                            className={`w-6 h-6 rounded-full border cursor-pointer transition ${
                              stickyColor === c.hex
                                ? "ring-2 ring-[#4262ff] ring-offset-1 border-[#4262ff]"
                                : "border-black/15"
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-11 rounded-[10px] bg-[#4262ff] hover:bg-[#3353ef] disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 transition cursor-pointer"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                <span>{submitting ? "Sending to board..." : "Submit to Board"}</span>
              </button>
            </form>
          )}
        </motion.div>

        <p className="text-center text-[11.5px] text-[#8e8e93]">
          Powered by <Link href="/" className="font-semibold text-[#1c1c1e] hover:underline">Memo</Link> · Open-Source Visual Workspace
        </p>
      </div>
    </div>
  );
}
