"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import Script from "next/script";
import { AnimatePresence, motion } from "motion/react";
import { createClient } from "@/lib/supabase/client";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { copyTextSafe } from "@/lib/id";
import MiroBrandLogo from "@/components/brand/MiroBrandLogo";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  X,
} from "lucide-react";

const GOOGLE_CLIENT_ID =
  process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ||
  "655658701241-tqeqieias8npau8fufra9t4a3h8q08g3.apps.googleusercontent.com";

interface GoogleCredentialResponse {
  credential?: string;
}

interface GoogleAccountsIdApi {
  initialize: (config: {
    client_id: string;
    nonce?: string;
    callback: (response: GoogleCredentialResponse) => void;
    ux_mode?: "popup" | "redirect";
    context?: "signin" | "signup" | "use";
    use_fedcm_for_prompt?: boolean;
  }) => void;
  renderButton: (
    parent: HTMLElement,
    options: {
      theme?: "outline" | "filled_blue" | "filled_black";
      size?: "large" | "medium" | "small";
      text?: "signin_with" | "signup_with" | "continue_with" | "signin";
      shape?: "rectangular" | "pill" | "circle" | "square";
      width?: number;
      logo_alignment?: "left" | "center";
    }
  ) => void;
  cancel?: () => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: GoogleAccountsIdApi;
      };
    };
  }
}

async function createCryptoNoncePair(): Promise<{
  rawNonce: string;
  hashedNonce: string;
} | null> {
  if (
    typeof window === "undefined" ||
    !window.crypto ||
    !window.crypto.subtle
  ) {
    return null;
  }
  const randomBytes = new Uint8Array(24);
  window.crypto.getRandomValues(randomBytes);
  const rawNonce = Array.from(randomBytes, (b) =>
    b.toString(16).padStart(2, "0")
  ).join("");
  const encoded = new TextEncoder().encode(rawNonce);
  const digest = await window.crypto.subtle.digest("SHA-256", encoded);
  const hashedNonce = Array.from(new Uint8Array(digest), (b) =>
    b.toString(16).padStart(2, "0")
  ).join("");
  return { rawNonce, hashedNonce };
}

function GoogleLogoSvg() {
  return (
    <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden="true">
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
        "This verification link has already been used. Your email is confirmed—sign in below.",
      urlError: null,
      needsGoogleSetup: false,
    };
  }

  if (errCode === "pkce_code_verifier_not_found") {
    return {
      otpExpiredNotice: null,
      urlError:
        "OAuth domain mismatch. Start Google sign-in from the primary app URL or add this origin to Supabase Redirect URLs.",
      needsGoogleSetup: false,
    };
  }

  if (errDesc || genericErr) {
    const decoded = errDesc
      ? decodeURIComponent(errDesc.replace(/\+/g, " "))
      : "Authentication failed. Please try again.";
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
  const [email, setEmail] = useState(() => searchParams.get("email") || "");
  const [password, setPassword] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [awaitingOtpType, setAwaitingOtpType] = useState<
    "signup" | "email" | null
  >(null);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [gsiScriptLoaded, setGsiScriptLoaded] = useState(false);
  const [gsiButtonRendered, setGsiButtonRendered] = useState(false);
  const gsiContainerRef = useRef<HTMLDivElement | null>(null);
  const rawNonceRef = useRef<string | null>(null);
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
  const projectRefMatch = supabaseUrl.match(
    /https?:\/\/([a-z0-9-]+)\.supabase\.co/i
  );
  const projectRef = projectRefMatch?.[1] || "_";
  const googleCallbackUri = supabaseUrl
    ? `${supabaseUrl.replace(/\/$/, "")}/auth/v1/callback`
    : "https://<project-ref>.supabase.co/auth/v1/callback";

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

  // Handle Google Identity Services ID Token directly on memoco.online (shows "Lanjutkan ke memoco" instead of *.supabase.co)
  const handleGoogleIdTokenCredential = useCallback(
    async (response: GoogleCredentialResponse) => {
      const idToken = response.credential;
      if (!idToken) return;

      setError(null);
      setNotice(null);
      setGoogleLoading(true);
      try {
        const supabase = createClient();
        const { data, error: idTokenErr } =
          await supabase.auth.signInWithIdToken({
            provider: "google",
            token: idToken,
            nonce: rawNonceRef.current ?? undefined,
          });

        if (idTokenErr) {
          throw idTokenErr;
        }

        // Sync Google display name & avatar into public.profiles
        const authUser = data.user;
        if (authUser) {
          const meta = (authUser.user_metadata ?? {}) as Record<
            string,
            unknown
          >;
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
            await supabase
              .from("profiles")
              .update(patch)
              .eq("id", authUser.id);
          }
        }

        const safeNext = nextPath.startsWith("/") ? nextPath : "/dashboard";
        router.push(safeNext);
        router.refresh();
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : "Google sign-in failed. Please try again.";
        setError(msg);
        setGoogleLoading(false);
      }
    },
    [nextPath, router]
  );

  // Initialize official Google Identity Services button once script is available
  useEffect(() => {
    if (typeof window === "undefined" || !GOOGLE_CLIENT_ID) return;
    const gsi = window.google?.accounts?.id;
    const container = gsiContainerRef.current;
    if (!gsi || !container) return;

    // Only use GSI on secure origins or localhost (GSI rejects plain HTTP LAN IPs)
    const isSecureOrLocal =
      window.location.protocol === "https:" ||
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1";
    if (!isSecureOrLocal) return;

    let cancelled = false;
    async function initGsi() {
      const noncePair = await createCryptoNoncePair();
      if (cancelled || !window.google?.accounts?.id || !gsiContainerRef.current) {
        return;
      }
      rawNonceRef.current = noncePair?.rawNonce ?? null;

      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        nonce: noncePair?.hashedNonce,
        callback: (res) => {
          void handleGoogleIdTokenCredential(res);
        },
        ux_mode: "popup",
        context: mode === "signup" ? "signup" : "signin",
        use_fedcm_for_prompt: true,
      });

      gsiContainerRef.current.innerHTML = "";
      const targetWidth = Math.max(
        260,
        Math.min(348, Math.floor(gsiContainerRef.current.clientWidth || 348))
      );
      window.google.accounts.id.renderButton(gsiContainerRef.current, {
        theme: "outline",
        size: "large",
        text: "continue_with",
        shape: "rectangular",
        width: targetWidth,
        logo_alignment: "center",
      });
      setGsiButtonRendered(true);
    }

    void initGsi();
    return () => {
      cancelled = true;
      window.google?.accounts?.id?.cancel?.();
    };
  }, [gsiScriptLoaded, handleGoogleIdTokenCredential, mode]);

  async function handleGoogleSignIn(bypassPreflight = false) {
    if (googleLoading || loading) return;
    setError(null);
    setNotice(null);
    setGoogleLoading(true);

    try {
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
          // Proceed directly to signInWithOAuth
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
        err instanceof Error ? err.message : "Failed to start Google sign-in.";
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
        setNotice("Sign-in link sent. Check your inbox or enter the 6-digit code below.");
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
          setNotice("This email is already registered. Sign in with your password.");
          return;
        }

        if (data.session) {
          router.push(nextPath);
          router.refresh();
          return;
        }

        setAwaitingOtpType("signup");
        setNotice("Account created. Check your inbox to confirm your email.");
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
        err instanceof Error ? err.message : "Authentication failed.";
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
    <div
      style={{
        backgroundImage:
          "radial-gradient(rgba(28, 28, 30, 0.1) 1px, transparent 1px)",
        backgroundSize: "20px 20px",
      }}
      className="min-h-screen bg-[#fbfaf8] text-[#1c1c1e] flex flex-col"
    >
      <header className="h-14 px-4 sm:px-6 flex items-center justify-between">
        <Link href="/" className="flex items-center">
          <MiroBrandLogo size="sm" showWordmark />
        </Link>
        <Link
          href="/"
          className="text-[13px] text-[#656871] hover:text-[#1c1c1e] transition"
        >
          Back to home
        </Link>
      </header>

      <div className="flex-1 flex items-center justify-center p-3.5 sm:p-6">
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18 }}
          className="w-full max-w-[396px] bg-white border border-[#e4e4e0] rounded-[12px] shadow-[0_8px_28px_rgba(15,23,42,0.05),0_1px_2px_rgba(15,23,42,0.03)] p-5 sm:p-6"
        >
          <div className="mb-5">
            <h1 className="text-[19px] font-semibold tracking-[-0.015em] text-[#1c1c1e]">
              {mode === "signup"
                ? "Create your account"
                : mode === "magic"
                  ? "Sign in with email link"
                  : "Sign in to Memo"}
            </h1>
          </div>

          {/* Segmented Mode Control */}
          <div className="grid grid-cols-3 rounded-[8px] bg-[#f3f3f1] p-0.5 text-[12.5px] font-medium mb-5">
            {(
              [
                { id: "signin", label: "Sign in" },
                { id: "signup", label: "Sign up" },
                { id: "magic", label: "Email link" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setMode(tab.id);
                  setAwaitingOtpType(null);
                  setError(null);
                  setNotice(null);
                }}
                className={`h-7 rounded-[6px] transition cursor-pointer ${
                  mode === tab.id
                    ? "bg-white text-[#1c1c1e] shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
                    : "text-[#656871] hover:text-[#1c1c1e]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Google Identity Services Direct Sign-In (shows "Lanjutkan ke memoco" on memoco.online) */}
          <Script
            src="https://accounts.google.com/gsi/client"
            strategy="afterInteractive"
            onLoad={() => setGsiScriptLoaded(true)}
            onReady={() => setGsiScriptLoaded(true)}
          />

          <div className="space-y-2">
            {/* Official Google GSI Button Container (renders on HTTPS / localhost) */}
            <div
              className={`relative w-full flex justify-center ${
                gsiButtonRendered ? "min-h-[42px]" : "h-0 overflow-hidden"
              }`}
            >
              <div
                ref={gsiContainerRef}
                className="w-full flex justify-center"
              />
              {googleLoading && gsiButtonRendered && (
                <div className="absolute inset-0 bg-white/80 backdrop-blur-[1px] rounded-[8px] flex items-center justify-center gap-2 text-xs font-medium text-[#1c1c1e]">
                  <Loader2 className="w-4 h-4 animate-spin text-[#4262ff]" />
                  <span>Signing in with Google...</span>
                </div>
              )}
            </div>

            {/* Fallback OAuth Button (shown if GSI blocked/LAN HTTP, or as subtle fallback link) */}
            {!gsiButtonRendered ? (
              <button
                type="button"
                disabled={googleLoading || loading}
                onClick={() => void handleGoogleSignIn(false)}
                className="w-full h-9.5 px-3.5 rounded-[8px] border border-[#dcdcd8] bg-white hover:bg-[#f7f7f5] disabled:opacity-60 text-[#1c1c1e] font-medium text-[13.5px] flex items-center justify-center gap-2.5 transition cursor-pointer"
              >
                {googleLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#4262ff]" />
                ) : (
                  <GoogleLogoSvg />
                )}
                <span>Continue with Google</span>
              </button>
            ) : (
              <div className="text-center">
                <button
                  type="button"
                  disabled={googleLoading || loading}
                  onClick={() => void handleGoogleSignIn(false)}
                  className="text-[11px] text-[#8e8e93] hover:text-[#4262ff] transition cursor-pointer"
                >
                  Popup blocked? Use standard redirect
                </button>
              </div>
            )}
          </div>

          <AnimatePresence>
            {showGoogleSetupGuide && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                className="mt-3 p-3.5 rounded-[8px] bg-[#fafaf9] border border-[#e4e4e0] text-xs space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold text-[#1c1c1e]">
                    Enable Google provider in Supabase
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowGoogleSetupGuide(false)}
                    className="text-[#8e8e93] hover:text-[#1c1c1e] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <ol className="list-decimal pl-4 space-y-1.5 text-[11.5px] text-[#555861] leading-snug">
                  <li>
                    Add this redirect URI in{" "}
                    <a
                      href="https://console.cloud.google.com/auth/clients"
                      target="_blank"
                      rel="noreferrer"
                      className="text-[#4262ff] underline inline-flex items-center gap-0.5"
                    >
                      Google Cloud <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                    :
                    <div className="mt-1 flex items-center gap-1">
                      <code className="flex-1 px-2 py-1 rounded bg-white border border-[#e4e4e0] text-[10.5px] truncate">
                        {googleCallbackUri}
                      </code>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyValue("gcb", googleCallbackUri)
                        }
                        className="px-2 py-1 rounded bg-white border border-[#e4e4e0] hover:bg-[#f4f4f2] cursor-pointer shrink-0"
                      >
                        {copiedField === "gcb" ? (
                          <Check className="w-3 h-3 text-[#1c1c1e]" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                      </button>
                    </div>
                  </li>
                  <li>
                    Enable Google in{" "}
                    <a
                      href={`https://supabase.com/dashboard/project/${projectRef}/auth/providers?provider=Google`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[#4262ff] underline inline-flex items-center gap-0.5"
                    >
                      Supabase Auth <ExternalLink className="w-2.5 h-2.5" />
                    </a>{" "}
                    and add{" "}
                    <code className="px-1 py-0.5 rounded bg-white border border-[#e4e4e0] text-[10.5px]">
                      {appCallbackUrl}
                    </code>{" "}
                    to Redirect URLs.
                  </li>
                </ol>
                <button
                  type="button"
                  onClick={() => {
                    setShowGoogleSetupGuide(false);
                    void handleGoogleSignIn(true);
                  }}
                  className="w-full h-8 px-3 rounded-[7px] bg-[#4262ff] hover:bg-[#3353ef] text-white font-medium text-xs cursor-pointer"
                >
                  Retry Google sign-in
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="my-4 flex items-center gap-3">
            <div className="h-px flex-1 bg-[#ecece9]" />
            <span className="text-[11.5px] text-[#8e8e93]">or</span>
            <div className="h-px flex-1 bg-[#ecece9]" />
          </div>

          {nonDefaultPort && mode === "magic" && (
            <div className="mb-3.5 p-2.5 rounded-[8px] bg-[#fafaf9] border border-[#e4e4e0] text-[#555861] text-[11.5px] flex items-start gap-2">
              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#656871]" />
              <span>
                Running on port <strong>{nonDefaultPort}</strong>. Ensure{" "}
                <code>{`http://localhost:${nonDefaultPort}/**`}</code> is listed in
                Supabase Redirect URLs.
              </span>
            </div>
          )}

          {error && (
            <div className="mb-3.5 p-3 rounded-[8px] bg-rose-50/70 border border-rose-200 text-rose-700 text-xs leading-relaxed">
              {error}
            </div>
          )}

          {notice && (
            <div className="mb-3.5 p-3 rounded-[8px] bg-[#f5f5f3] border border-[#e4e4e0] text-[#1c1c1e] text-xs leading-relaxed flex items-start gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[#4262ff]" />
              <span>{notice}</span>
            </div>
          )}

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
            {mode === "signup" && (
              <div>
                <label className="block text-[12px] font-medium text-[#3a3a3c] mb-1">
                  Name
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Alex Morgan"
                  className="w-full h-10 sm:h-9.5 px-3 text-[16px] sm:text-[13.5px] rounded-[8px] border border-[#dcdcd8] bg-white focus:outline-none focus:border-[#4262ff]"
                />
              </div>
            )}

            <div>
              <label className="block text-[12px] font-medium text-[#3a3a3c] mb-1">
                Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.com"
                className="w-full h-10 sm:h-9.5 px-3 text-[16px] sm:text-[13.5px] rounded-[8px] border border-[#dcdcd8] bg-white focus:outline-none focus:border-[#4262ff]"
              />
            </div>

            {mode !== "magic" && (
              <div>
                <label className="block text-[12px] font-medium text-[#3a3a3c] mb-1">
                  Password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full h-10 sm:h-9.5 px-3 text-[16px] sm:text-[13.5px] rounded-[8px] border border-[#dcdcd8] bg-white focus:outline-none focus:border-[#4262ff]"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={loading || googleLoading}
              className="w-full h-9.5 px-4 rounded-[8px] bg-[#4262ff] hover:bg-[#3353ef] disabled:opacity-60 text-white font-medium text-[13.5px] flex items-center justify-center transition cursor-pointer"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : mode === "signup" ? (
                "Create account"
              ) : mode === "magic" ? (
                "Send sign-in link"
              ) : (
                "Sign in"
              )}
            </button>
          </form>

          {awaitingOtpType && (
            <form
              onSubmit={(e) => void handleVerifyOtpCode(e)}
              className="mt-4 pt-4 border-t border-[#ecece9] space-y-2"
            >
              <label className="block text-[12px] font-medium text-[#3a3a3c]">
                Verification code
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  placeholder="6-digit code"
                  className="flex-1 h-9 px-3 text-[13px] font-mono rounded-[8px] border border-[#dcdcd8] focus:outline-none focus:border-[#4262ff]"
                />
                <button
                  type="submit"
                  disabled={loading || !otpCode.trim()}
                  className="h-9 px-3.5 rounded-[8px] bg-[#1c1c1e] hover:bg-[#2c2c2e] disabled:opacity-50 text-white text-xs font-medium cursor-pointer"
                >
                  Verify
                </button>
              </div>
            </form>
          )}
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
          <Loader2 className="w-5 h-5 animate-spin text-[#4262ff]" />
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
