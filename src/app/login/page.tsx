"use client";

import { Suspense, useEffect, useState, useSyncExternalStore } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { createClient } from "@/lib/supabase/client";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { copyTextSafe } from "@/lib/id";
import MiroBrandLogo from "@/components/brand/MiroBrandLogo";
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Hash,
  KeyRound,
  Layers,
  Loader2,
  Mail,
  Sparkles,
  User as UserIcon,
  X,
} from "lucide-react";

function GoogleLogoSvg() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

const emptySubscribe = () => () => {};

function getBrowserNonDefaultPort(): string | null {
  if (typeof window === "undefined") return null;
  if (
    window.location.hostname === "localhost" &&
    window.location.port &&
    window.location.port !== "3000"
  ) {
    return window.location.port;
  }
  return null;
}

function readInitialAuthUrlStatus(searchParams: URLSearchParams): {
  otpExpiredNotice: string | null;
  urlError: string | null;
  needsGoogleSetup: boolean;
} {
  const hash =
    typeof window !== "undefined" && window.location.hash.startsWith("#")
      ? window.location.hash.slice(1)
      : "";
  const hashParams = new URLSearchParams(hash);

  const errCode =
    hashParams.get("error_code") || searchParams.get("error_code");
  const errDesc =
    hashParams.get("error_description") ||
    searchParams.get("error_description");
  const genericErr = hashParams.get("error") || searchParams.get("error");

  if (errCode === "otp_expired") {
    return {
      otpExpiredNotice:
        "Tautan verifikasi email bersifat sekali pakai dan sudah terpakai (email Anda sudah aktif!). Silakan langsung masuk di bawah.",
      urlError: null,
      needsGoogleSetup: false,
    };
  }

  if (errCode === "pkce_code_verifier_not_found") {
    return {
      otpExpiredNotice: null,
      urlError:
        "Domain tempat Anda memulai Login Google berbeda dengan domain tujuan redirect Supabase (misalnya login dimulai dari URL Preview Vercel sementara Supabase mengarahkan balik ke domain utama). Buka langsung domain utama aplikasi Anda atau tambahkan URL domain ini ke Supabase -> Authentication -> URL Configuration -> Redirect URLs, lalu klik Masuk dengan Google lagi.",
      needsGoogleSetup: false,
    };
  }

  if (errDesc || genericErr) {
    const decoded = errDesc
      ? decodeURIComponent(errDesc.replace(/\+/g, " "))
      : "Sesi autentikasi gagal diproses. Silakan coba kembali.";
    if (/provider is not enabled|Unsupported provider/i.test(decoded)) {
      return {
        otpExpiredNotice: null,
        urlError: null,
        needsGoogleSetup: true,
      };
    }
    return {
      otpExpiredNotice: null,
      urlError: decoded,
      needsGoogleSetup: false,
    };
  }

  return {
    otpExpiredNotice: null,
    urlError: null,
    needsGoogleSetup: false,
  };
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialMode =
    searchParams.get("mode") === "signup" ? "signup" : "signin";
  const nextPath = searchParams.get("next") || "/dashboard";

  const initialUrlStatus = readInitialAuthUrlStatus(
    new URLSearchParams(searchParams.toString())
  );

  const [mode, setMode] = useState<"signin" | "signup" | "magic">(
    initialUrlStatus.otpExpiredNotice ? "signin" : initialMode
  );
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [awaitingOtpType, setAwaitingOtpType] = useState<
    "signup" | "email" | null
  >(null);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [showGoogleSetupGuide, setShowGoogleSetupGuide] = useState(
    initialUrlStatus.needsGoogleSetup
  );
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(initialUrlStatus.urlError);
  const [notice, setNotice] = useState<string | null>(
    initialUrlStatus.otpExpiredNotice
  );
  const nonDefaultPort = useSyncExternalStore(
    emptySubscribe,
    getBrowserNonDefaultPort,
    () => null
  );

  const { url: supabaseUrl, publishableKey: supabasePublishableKey } =
    getSupabaseEnv();
  const projectRefMatch = supabaseUrl.match(/https?:\/\/([a-z0-9-]+)\.supabase\.co/i);
  const projectRef = projectRefMatch?.[1] || "_";
  const googleCallbackUri = supabaseUrl
    ? `${supabaseUrl.replace(/\/$/, "")}/auth/v1/callback`
    : "https://<project-ref>.supabase.co/auth/v1/callback";

  // Handle implicit `#access_token=...` hash callback & clean error query params from address bar
  useEffect(() => {
    if (typeof window === "undefined") return;

    const hash = window.location.hash.startsWith("#")
      ? window.location.hash.slice(1)
      : "";
    const hashParams = new URLSearchParams(hash);

    if (hashParams.has("access_token")) {
      const supabase = createClient();
      void supabase.auth.getSession().then(({ data }) => {
        if (data.session) {
          router.push(nextPath);
          router.refresh();
        }
      });
      return;
    }

    if (
      hashParams.has("error") ||
      hashParams.has("error_code") ||
      searchParams.has("error") ||
      searchParams.has("error_code")
    ) {
      window.history.replaceState(
        null,
        "",
        `/login?next=${encodeURIComponent(nextPath)}`
      );
    }
  }, [nextPath, router, searchParams]);

  async function handleGoogleSignIn(bypassPreflight = false) {
    if (googleLoading || loading) return;
    setError(null);
    setNotice(null);
    setGoogleLoading(true);

    try {
      // Preflight check so if Google OAuth hasn't been toggled ON in Supabase Dashboard yet,
      // we display an interactive 3-step configuration helper instead of a raw 400 JSON page.
      if (!bypassPreflight && supabaseUrl) {
        try {
          const settingsRes = await fetch(
            `${supabaseUrl.replace(/\/$/, "")}/auth/v1/settings`,
            {
              headers: {
                apikey: supabasePublishableKey,
              },
            }
          );
          if (settingsRes.ok) {
            const settingsJson = (await settingsRes.json()) as {
              external?: { google?: boolean };
            };
            if (settingsJson?.external?.google === false) {
              setShowGoogleSetupGuide(true);
              setGoogleLoading(false);
              return;
            }
          }
        } catch {
          // Proceed directly to signInWithOAuth if preflight network check is blocked
        }
      }

      const supabase = createClient();
      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`;
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo,
          queryParams: {
            access_type: "offline",
            prompt: "select_account",
          },
        },
      });

      if (oauthError) {
        throw oauthError;
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Gagal memulai login Google.";
      if (/provider is not enabled|Unsupported provider/i.test(msg)) {
        setShowGoogleSetupGuide(true);
      } else {
        setError(msg);
      }
      setGoogleLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);

    const supabase = createClient();
    const cleanEmail = email.trim().toLowerCase();

    try {
      if (mode === "magic") {
        const { error: otpError } = await supabase.auth.signInWithOtp({
          email: cleanEmail,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
          },
        });
        if (otpError) throw otpError;
        setAwaitingOtpType("email");
        setNotice(
          "Magic Link / kode OTP telah dikirim ke email Anda! Klik tautan di inbox (hanya 1x klik) atau masukkan kode 6 digit jika tersedia."
        );
      } else if (mode === "signup") {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            data: {
              full_name: fullName.trim() || cleanEmail.split("@")[0],
            },
            emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
          },
        });
        if (signUpError) throw signUpError;

        if (
          data.user &&
          Array.isArray(data.user.identities) &&
          data.user.identities.length === 0
        ) {
          const { error: autoSignInErr } =
            await supabase.auth.signInWithPassword({
              email: cleanEmail,
              password,
            });
          if (!autoSignInErr) {
            router.push(nextPath);
            router.refresh();
            return;
          }
          setMode("signin");
          setNotice(
            "Email ini sudah terdaftar dan aktif! Silakan masukkan password Anda pada tab Masuk."
          );
          return;
        }

        if (data.session) {
          router.push(nextPath);
          router.refresh();
          return;
        }

        setAwaitingOtpType("signup");
        setNotice(
          "Akun berhasil dibuat! Cek inbox email Anda untuk konfirmasi, lalu masuk di tab Masuk."
        );
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (signInError) throw signInError;
        router.push(nextPath);
        router.refresh();
        return;
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Terjadi kesalahan autentikasi.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtpCode(e: React.FormEvent) {
    e.preventDefault();
    if (!otpCode.trim() || !email.trim() || !awaitingOtpType) return;
    setLoading(true);
    setError(null);
    const supabase = createClient();
    const { error: verifyErr } = await supabase.auth.verifyOtp({
      email: email.trim().toLowerCase(),
      token: otpCode.trim(),
      type: awaitingOtpType,
    });
    setLoading(false);
    if (verifyErr) {
      setError(verifyErr.message);
      return;
    }
    router.push(nextPath);
    router.refresh();
  }

  function handleCopyValue(key: string, val: string) {
    void copyTextSafe(val);
    setCopiedField(key);
    setTimeout(() => {
      setCopiedField((cur) => (cur === key ? null : cur));
    }, 1800);
  }

  const appCallbackUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/auth/callback`
      : "http://localhost:3001/auth/callback";

  return (
    <div className="min-h-screen bg-[#fbf7ef] text-[#050038] flex flex-col lg:flex-row">
      {/* Left Miro Navy Brand Panel */}
      <div className="hidden lg:flex lg:w-1/2 bg-[#050038] text-white p-12 flex-col justify-between relative overflow-hidden">
        <div
          className="absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              "radial-gradient(#94a3b8 1.25px, transparent 1.25px)",
            backgroundSize: "24px 24px",
          }}
        />
        <Link href="/" className="relative z-10 flex items-center w-fit">
          <MiroBrandLogo size="md" showWordmark darkText={false} />
        </Link>

        <div className="relative z-10 max-w-md space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#ffd02f] text-[#050038] text-xs font-bold">
            <Sparkles className="w-3.5 h-3.5" />
            The Innovation Workspace
          </div>
          <h1 className="font-miro-display text-4xl font-extrabold leading-tight">
            Dari brainstorming bebas hingga eksekusi sistem dalam satu kanvas.
          </h1>
          <p className="text-slate-400 text-sm leading-relaxed">
            Dilengkapi Teams &amp; Spaces, Sticky Notes, Smart Connectors,
            Frames presentasi, AI Sidekick <code>/drive</code>, dan Template
            Marketplace.
          </p>

          <div className="grid grid-cols-2 gap-3 pt-2">
            <div className="p-4 rounded-xl bg-amber-200 text-slate-900 shadow-lg -rotate-1">
              <p className="text-xs font-semibold uppercase tracking-wider opacity-60">
                Google Sign-In
              </p>
              <p className="text-sm font-medium mt-1">
                Masuk 1-klik dengan akun Google &amp; sinkron foto profil otomatis!
              </p>
            </div>
            <div className="p-4 rounded-xl bg-emerald-200 text-slate-900 shadow-lg rotate-1">
              <p className="text-xs font-semibold uppercase tracking-wider opacity-60">
                Realtime Sync
              </p>
              <p className="text-sm font-medium mt-1">
                Undang rekan tim atau bagikan template ke seluruh workspace.
              </p>
            </div>
          </div>
        </div>

        <p className="relative z-10 text-xs text-slate-500">
          Memo Visual Workspace • Next.js + Supabase Realtime
        </p>
      </div>

      {/* Right Auth Form */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-12">
        <motion.div
          initial={{ opacity: 0, y: 12, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: "spring", stiffness: 420, damping: 32 }}
          className="w-full max-w-md bg-white border border-slate-200/90 rounded-2xl shadow-sm p-8"
        >
          <div className="flex items-center justify-between mb-6">
            <Link href="/" className="flex items-center lg:hidden">
              <MiroBrandLogo size="sm" showWordmark />
            </Link>
            <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-medium ml-auto">
              <button
                type="button"
                onClick={() => {
                  setMode("signin");
                  setAwaitingOtpType(null);
                  setError(null);
                  setNotice(null);
                }}
                className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                  mode === "signin"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Masuk
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("signup");
                  setAwaitingOtpType(null);
                  setError(null);
                  setNotice(null);
                }}
                className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                  mode === "signup"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Daftar
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("magic");
                  setAwaitingOtpType(null);
                  setError(null);
                  setNotice(null);
                }}
                className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                  mode === "magic"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Magic Link
              </button>
            </div>
          </div>

          <div className="mb-5">
            <h2 className="font-miro-display text-2xl font-extrabold text-[#050038]">
              {mode === "signup"
                ? "Sign up free to Memo"
                : mode === "magic"
                  ? "Sign in with Magic Link"
                  : "Sign in to Memo"}
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              {mode === "signup"
                ? "Otomatis menyiapkan Team, Space, dan Board pertama Anda."
                : mode === "magic"
                  ? "Kami akan mengirimkan tautan masuk instan ke email Anda."
                  : "Masuk dengan akun Google atau Email untuk membuka Dashboard Anda."}
            </p>
          </div>

          {/* PRIMARY GOOGLE OAUTH BUTTON (Miro-Style 1-Click Sign In with Google) */}
          <button
            type="button"
            disabled={googleLoading || loading}
            onClick={() => void handleGoogleSignIn(false)}
            className="w-full py-2.5 px-4 rounded-[10px] border border-[#d6d8e0] bg-white hover:bg-[#f7f8fa] disabled:opacity-60 text-[#050038] font-semibold text-sm flex items-center justify-center gap-2.5 shadow-2xs transition cursor-pointer"
          >
            {googleLoading ? (
              <Loader2 className="w-4.5 h-4.5 animate-spin text-[#4262ff]" />
            ) : (
              <GoogleLogoSvg />
            )}
            <span>
              {mode === "signup"
                ? "Daftar dengan Google"
                : "Lanjutkan dengan Google"}
            </span>
          </button>

          {/* Interactive Google OAuth Setup Helper (Shown only if Google provider isn't toggled on yet in Supabase Dashboard) */}
          <AnimatePresence>
            {showGoogleSetupGuide && (
              <motion.div
                initial={{ opacity: 0, y: -6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -4, scale: 0.98 }}
                transition={{ type: "spring", stiffness: 450, damping: 30 }}
                className="mt-3.5 p-4 rounded-xl bg-[#f5f7ff] border border-[#c7d4ff] text-xs space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="font-bold text-[#050038]">
                    Aktifkan Provider Google di Supabase (1 Menit)
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowGoogleSetupGuide(false)}
                    className="text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <ol className="list-decimal pl-4 space-y-1.5 text-[11.5px] text-[#3a3f52] leading-snug">
                  <li>
                    Di{" "}
                    <a
                      href="https://console.cloud.google.com/auth/clients"
                      target="_blank"
                      rel="noreferrer"
                      className="text-[#4262ff] font-semibold underline inline-flex items-center gap-0.5"
                    >
                      Google Cloud Console <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                    , tambahkan <strong>Authorized redirect URI</strong> ini:
                    <div className="mt-1 flex items-center gap-1">
                      <code className="flex-1 px-2 py-1 rounded bg-white border border-[#dce2f5] text-[10.5px] truncate">
                        {googleCallbackUri}
                      </code>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyValue("gcb", googleCallbackUri)
                        }
                        className="px-2 py-1 rounded bg-white border border-[#dce2f5] hover:bg-slate-50 font-semibold cursor-pointer shrink-0"
                      >
                        {copiedField === "gcb" ? (
                          <Check className="w-3 h-3 text-emerald-600" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                      </button>
                    </div>
                  </li>
                  <li>
                    Buka{" "}
                    <a
                      href={`https://supabase.com/dashboard/project/${projectRef}/auth/providers?provider=Google`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[#4262ff] font-semibold underline inline-flex items-center gap-0.5"
                    >
                      Supabase Auth → Google <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                    , aktifkan <strong>Enable Sign in with Google</strong>, lalu isi <em>Client ID</em> &amp; <em>Client Secret</em>.
                  </li>
                  <li>
                    Pastikan URL aplikasi ini terdaftar di{" "}
                    <a
                      href={`https://supabase.com/dashboard/project/${projectRef}/auth/url-configuration`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[#4262ff] font-semibold underline"
                    >
                      Redirect URLs
                    </a>
                    :
                    <div className="mt-1 flex items-center gap-1">
                      <code className="flex-1 px-2 py-1 rounded bg-white border border-[#dce2f5] text-[10.5px] truncate">
                        {appCallbackUrl}
                      </code>
                      <button
                        type="button"
                        onClick={() => handleCopyValue("acb", appCallbackUrl)}
                        className="px-2 py-1 rounded bg-white border border-[#dce2f5] hover:bg-slate-50 font-semibold cursor-pointer shrink-0"
                      >
                        {copiedField === "acb" ? (
                          <Check className="w-3 h-3 text-emerald-600" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                      </button>
                    </div>
                  </li>
                </ol>
                <button
                  type="button"
                  onClick={() => {
                    setShowGoogleSetupGuide(false);
                    void handleGoogleSignIn(true);
                  }}
                  className="w-full py-2 px-3 rounded-lg bg-[#4262ff] hover:bg-[#3353ef] text-white font-semibold text-xs cursor-pointer"
                >
                  Sudah Diaktifkan — Lanjut Masuk dengan Google →
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Divider */}
          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-slate-200" />
            <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              atau dengan email
            </span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          {/* Non-3000 port Redirect URL hint for Magic Links */}
          {nonDefaultPort && mode === "magic" && (
            <div className="mb-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
              <span>
                App berjalan di port <strong>{nonDefaultPort}</strong>. Pastikan{" "}
                <code>{`http://localhost:${nonDefaultPort}/**`}</code> ditambahkan ke{" "}
                <em>Redirect URLs</em> di Dashboard Supabase.
              </span>
            </div>
          )}

          {error && (
            <div className="mb-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs leading-relaxed">
              {error}
            </div>
          )}

          {notice && (
            <div className="mb-4 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs leading-relaxed flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-emerald-600" />
              <span>{notice}</span>
            </div>
          )}

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            {mode === "signup" && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Nama Lengkap
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Misal: Budi Santoso"
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Alamat Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@perusahaan.com"
                  className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                />
              </div>
            </div>

            {mode !== "magic" && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading || googleLoading}
              className="w-full py-2.5 px-4 rounded-[8px] bg-[#4262ff] hover:bg-[#3353ef] disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  {mode === "signup"
                    ? "Buat Workspace & Mulai"
                    : mode === "magic"
                      ? "Kirim Magic Link"
                      : "Masuk ke Memo"}
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Optional Direct 6-Digit OTP Verification Box */}
          {awaitingOtpType && (
            <form
              onSubmit={(e) => void handleVerifyOtpCode(e)}
              className="mt-4 pt-4 border-t border-slate-100 space-y-2.5"
            >
              <label className="block text-xs font-semibold text-slate-700">
                Punya kode OTP 6 digit dari email? Verifikasi langsung di sini:
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Hash className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    placeholder="123456"
                    className="w-full pl-8 pr-3 py-2 text-sm font-mono rounded-xl border border-slate-200 focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading || !otpCode.trim()}
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                >
                  Verifikasi
                </button>
              </div>
            </form>
          )}

          <div className="mt-6 pt-5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span className="flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-indigo-500" />
              Free Plan: 3 Editable Boards / Team
            </span>
            <Link
              href="/"
              className="font-medium text-indigo-600 hover:underline"
            >
              Ke Beranda
            </Link>
          </div>
        </motion.div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#fbfaf8]">
          <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
