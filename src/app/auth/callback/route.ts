import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { EmailOtpType } from "@supabase/supabase-js";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const flowId = searchParams.get("sb_flow_id");
  const token_hash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const errorParam = searchParams.get("error");
  const errorCode = searchParams.get("error_code");
  const errorDesc = searchParams.get("error_description");
  const next = searchParams.get("next") ?? "/dashboard";
  const safeNext = next.startsWith("/") ? next : "/dashboard";

  const forwardedHost = request.headers.get("x-forwarded-host");
  const isLocalEnv = process.env.NODE_ENV === "development";
  const redirectOrigin =
    !isLocalEnv && forwardedHost ? `https://${forwardedHost}` : origin;

  if (errorParam || errorCode) {
    const loginUrl = new URL("/login", redirectOrigin);
    if (errorCode) loginUrl.searchParams.set("error_code", errorCode);
    if (errorDesc) loginUrl.searchParams.set("error_description", errorDesc);
    if (!errorCode && errorParam) loginUrl.searchParams.set("error", errorParam);
    loginUrl.searchParams.set("next", safeNext);
    return NextResponse.redirect(loginUrl);
  }

  const supabase = await createClient();

  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(
      code,
      flowId ? { flowId } : undefined
    );
    if (!error) {
      // Sync Google OAuth display name & avatar photo into public.profiles when available
      const authUser = data.user;
      if (authUser) {
        const meta = (authUser.user_metadata ?? {}) as Record<string, unknown>;
        const googleAvatar =
          (typeof meta.avatar_url === "string" && meta.avatar_url.trim()) ||
          (typeof meta.picture === "string" && meta.picture.trim()) ||
          null;
        const googleName =
          (typeof meta.full_name === "string" && meta.full_name.trim()) ||
          (typeof meta.name === "string" && meta.name.trim()) ||
          null;

        if (googleAvatar || googleName) {
          const patch: { avatar_url?: string; full_name?: string } = {};
          if (googleAvatar) patch.avatar_url = googleAvatar;
          if (googleName) patch.full_name = googleName;
          await supabase.from("profiles").update(patch).eq("id", authUser.id);
        }
      }

      return NextResponse.redirect(`${redirectOrigin}${safeNext}`);
    }

    const loginUrl = new URL("/login", redirectOrigin);
    loginUrl.searchParams.set(
      "error_code",
      error.code || "code_exchange_failed"
    );
    loginUrl.searchParams.set("error_description", error.message);
    loginUrl.searchParams.set("next", safeNext);
    return NextResponse.redirect(loginUrl);
  }

  if (token_hash && type) {
    const { error } = await supabase.auth.verifyOtp({
      type,
      token_hash,
    });
    if (!error) {
      return NextResponse.redirect(`${redirectOrigin}${safeNext}`);
    }
    const loginUrl = new URL("/login", redirectOrigin);
    loginUrl.searchParams.set("error_code", error.code || "otp_failed");
    loginUrl.searchParams.set("error_description", error.message);
    loginUrl.searchParams.set("next", safeNext);
    return NextResponse.redirect(loginUrl);
  }

  // Note: If Supabase sent an error in the URL `#hash` fragment (e.g. #error_code=otp_expired),
  // the browser preserves the `#hash` across this redirect so `/login` can inspect and display it cleanly.
  const fallbackUrl = new URL("/login", redirectOrigin);
  fallbackUrl.searchParams.set("error", "auth_callback_failed");
  fallbackUrl.searchParams.set("next", safeNext);
  return NextResponse.redirect(fallbackUrl);
}
