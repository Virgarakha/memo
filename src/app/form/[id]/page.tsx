import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import PublicFormClient from "@/components/forms/PublicFormClient";
import MiroBrandLogo from "@/components/brand/MiroBrandLogo";
import type { FormFieldDef, FormFieldType } from "@/types/memo";

export const dynamic = "force-dynamic";

export default async function PublicFormPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: form } = await supabase
    .from("board_forms")
    .select("*")
    .eq("id", id)
    .eq("is_active", true)
    .maybeSingle();

  if (!form) {
    return (
      <div className="min-h-dvh bg-[#f7f7f4] flex flex-col items-center justify-center px-4 text-center space-y-4">
        <MiroBrandLogo size="md" showWordmark />
        <div className="max-w-sm p-6 rounded-2xl bg-white border border-[#e4e4e0] space-y-2">
          <h1 className="text-lg font-bold text-[#1c1c1e]">
            Form unavailable
          </h1>
          <p className="text-xs text-[#656871]">
            This intake form was closed by the board owner or does not exist.
          </p>
          <Link
            href="/"
            className="inline-flex items-center justify-center h-9 px-4 mt-2 rounded-lg bg-[#1c1c1e] text-white text-xs font-semibold"
          >
            Back to Memo
          </Link>
        </div>
      </div>
    );
  }

  const rawFields = Array.isArray(form.fields) ? form.fields : [];
  const fields: FormFieldDef[] = rawFields
    .map((item, idx): FormFieldDef | null => {
      if (!item || typeof item !== "object" || Array.isArray(item)) return null;
      const obj = item as Record<string, unknown>;
      return {
        id: typeof obj.id === "string" ? obj.id : `f_${idx}`,
        label: typeof obj.label === "string" ? obj.label : `Question ${idx + 1}`,
        type: (typeof obj.type === "string"
          ? obj.type
          : "short_text") as FormFieldType,
        required: Boolean(obj.required),
        placeholder:
          typeof obj.placeholder === "string" ? obj.placeholder : "",
        options: Array.isArray(obj.options)
          ? obj.options.map((o) => String(o))
          : undefined,
      };
    })
    .filter((f): f is FormFieldDef => f !== null);

  return (
    <PublicFormClient
      formId={form.id}
      title={form.title}
      description={form.description}
      targetKind={form.target_kind as "sticky" | "kanban" | "table"}
      defaultStickyColor={form.sticky_color || "#fff394"}
      fields={fields}
    />
  );
}
