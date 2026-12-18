import Link from "next/link";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { BOARD_TEMPLATES } from "@/lib/templates";
import MiroBrandLogo from "@/components/brand/MiroBrandLogo";
import {
  ArrowRight,
  FolderKanban,
  Globe,
  Layers,
  MousePointer2,
  Share2,
  Sparkles,
  Users,
  Zap,
} from "lucide-react";

export default async function LandingPage() {
  const { configured } = getSupabaseEnv();
  let isLoggedIn = false;

  if (configured) {
    try {
      const supabase = await createClient();
      const { data } = await supabase.auth.getClaims();
      isLoggedIn = Boolean(data?.claims?.sub);
    } catch {
      isLoggedIn = false;
    }
  }

  return (
    <div className="min-h-screen bg-[#fbf7ef] text-[#050038] flex flex-col">
      {/* Top Miro Navbar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#e6e6e6]">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-8">
            <Link href="/" className="flex items-center">
              <MiroBrandLogo size="md" showWordmark />
            </Link>
            <nav className="hidden md:flex items-center gap-6 text-[14px] font-medium text-[#050038]/80">
              <a href="#features" className="hover:text-[#4262ff] transition">
                Product
              </a>
              <a href="#templates" className="hover:text-[#4262ff] transition">
                Templates
              </a>
              <a href="#sharing" className="hover:text-[#4262ff] transition">
                Collaboration
              </a>
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            {isLoggedIn ? (
              <>
                <Link
                  href="/board/new"
                  className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] border border-[#e6e6e6] bg-white hover:bg-[#f2f2f3] text-xs font-semibold text-[#050038] transition"
                >
                  <Zap className="w-3.5 h-3.5 text-[#4262ff]" />
                  memo.new
                </Link>
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-[8px] bg-[#4262ff] hover:bg-[#3353ef] text-white text-sm font-semibold transition"
                >
                  Go to Boards
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="px-3.5 py-2 rounded-[8px] text-sm font-semibold text-[#050038] hover:bg-[#f2f2f3] transition"
                >
                  Login
                </Link>
                <Link
                  href="/login?mode=signup"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-[8px] bg-[#4262ff] hover:bg-[#3353ef] text-white text-sm font-semibold transition"
                >
                  Sign up free
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1">
        <section className="relative overflow-hidden pt-16 pb-20 px-6">
          <div
            className="absolute inset-0 pointer-events-none opacity-45"
            style={{
              backgroundImage:
                "radial-gradient(rgba(5, 0, 56, 0.16) 1.1px, transparent 1.1px)",
              backgroundSize: "24px 24px",
            }}
          />

          <div className="max-w-6xl mx-auto relative z-10 text-center">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#ffd02f] text-[#050038] text-xs font-bold mb-6">
              <Sparkles className="w-3.5 h-3.5" />
              The Innovation Workspace
            </div>

            <h1 className="font-miro-display text-4xl sm:text-6xl font-extrabold text-[#050038] max-w-4xl mx-auto leading-[1.08]">
              Enter with a dream. Exit with the next big thing.
            </h1>

            <p className="mt-6 text-base sm:text-lg text-[#050038]/75 max-w-2xl mx-auto leading-relaxed">
              Bangun, rancang, dan presentasikan ide bersama tim Anda dalam satu
              kanvas kolaborasi visual dengan <strong>Spaces</strong>,{" "}
              <strong>Miro Formats</strong>, <strong>Slides Presentation</strong>,
              dan <strong>Live Cursors</strong>.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
              <Link
                href={isLoggedIn ? "/dashboard" : "/login?mode=signup"}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-[10px] bg-[#4262ff] hover:bg-[#3353ef] text-white font-semibold text-sm shadow-md shadow-[#4262ff]/20 transition"
              >
                {isLoggedIn
                  ? "Buka Workspace Anda"
                  : "Sign up free — Mulai Kanvas"}
                <ArrowRight className="w-4 h-4" />
              </Link>
              {!isLoggedIn && (
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2.5 px-5 py-3.5 rounded-[10px] bg-white hover:bg-[#f2f2f3] border border-[#dcdce0] text-[#050038] font-semibold text-sm shadow-2xs transition"
                >
                  <svg width="17" height="17" viewBox="0 0 48 48" aria-hidden="true">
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
                  <span>Masuk dengan Google</span>
                </Link>
              )}
              <a
                href="#templates"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-[10px] bg-white hover:bg-[#f2f2f3] border border-[#e6e6e6] text-[#050038] font-semibold text-sm transition"
              >
                Jelajahi Templates
              </a>
            </div>

            {/* Interactive-looking Canvas Mockup Preview */}
            <div className="mt-14 rounded-3xl border border-slate-200/90 bg-white shadow-xl overflow-hidden text-left">
              <div className="h-11 bg-slate-50 border-b border-slate-200 px-4 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="flex gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                  </div>
                  <span className="text-xs font-semibold text-slate-700 ml-2">
                    Product Discovery Space / Q1 Architecture &amp; Sprint Board
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex -space-x-1.5">
                    <span className="w-6 h-6 rounded-full bg-indigo-600 text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-white">
                      AK
                    </span>
                    <span className="w-6 h-6 rounded-full bg-emerald-600 text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-white">
                      SR
                    </span>
                    <span className="w-6 h-6 rounded-full bg-pink-600 text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-white">
                      VP
                    </span>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-[11px] font-semibold">
                    Share
                  </span>
                </div>
              </div>

              <div
                className="relative h-80 sm:h-96 p-6 overflow-hidden"
                style={{
                  backgroundImage:
                    "radial-gradient(#cbd5e1 1.25px, transparent 1.25px)",
                  backgroundSize: "20px 20px",
                }}
              >
                {/* Frame Container */}
                <div className="absolute left-8 top-8 right-8 bottom-8 rounded-2xl border-2 border-dashed border-slate-300 bg-white/60 p-5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Frame 01 • End-to-End System Flow
                  </span>

                  <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-6 items-center">
                    <div className="p-4 rounded-xl bg-amber-200/95 shadow-md -rotate-1 border border-amber-300">
                      <p className="text-xs font-bold text-amber-950">
                        💡 Riset Pengguna
                      </p>
                      <p className="text-xs text-amber-900 mt-1.5 leading-relaxed">
                        Pengguna butuh berpindah dari ide sticky notes ke
                        diagram sistem tanpa ganti aplikasi.
                      </p>
                      <div className="mt-3 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/70 text-[11px] font-semibold text-amber-950">
                        👍 6 votes
                      </div>
                    </div>

                    <div className="p-5 rounded-2xl bg-indigo-50 border-2 border-indigo-500 text-center shadow-sm">
                      <p className="text-xs font-bold uppercase text-indigo-500">
                        Core Engine
                      </p>
                      <p className="text-sm font-bold text-indigo-950 mt-1">
                        Infinite Canvas + Supabase Realtime
                      </p>
                    </div>

                    <div className="p-4 rounded-xl bg-emerald-200/95 shadow-md rotate-1 border border-emerald-300">
                      <p className="text-xs font-bold text-emerald-950">
                        🚀 Shipped Ready
                      </p>
                      <p className="text-xs text-emerald-900 mt-1.5 leading-relaxed">
                        Bagikan link publik ke klien sebagai Visitor atau undang
                        Editor via email.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Simulated Live Multiplayer Cursor */}
                <div className="hidden sm:flex items-center gap-1.5 absolute bottom-14 left-1/2 translate-x-8 pointer-events-none">
                  <MousePointer2 className="w-4 h-4 text-pink-600 fill-pink-600 -rotate-12" />
                  <span className="px-2 py-0.5 rounded-full bg-pink-600 text-white text-[11px] font-semibold shadow">
                    Sinta (Editing)
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* System Flows & Features Grid */}
        <section
          id="features"
          className="py-16 px-6 bg-white border-y border-slate-200/80"
        >
          <div className="max-w-6xl mx-auto">
            <div className="text-center max-w-2xl mx-auto mb-12">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                Arsitektur lengkap setara platform kolaborasi modern
              </h2>
              <p className="text-sm text-slate-500 mt-2">
                Seluruh alur mulai dari manajemen workspace hingga kontrol akses
                level database (PostgreSQL RLS).
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="p-6 rounded-2xl border border-slate-200 bg-[#fbfaf8]">
                <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center mb-4">
                  <FolderKanban className="w-5 h-5" />
                </div>
                <h3 className="font-bold text-base">
                  Teams, Spaces &amp; Kuota Freemium
                </h3>
                <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                  Kelompokkan board ke dalam kontekstual <em>Spaces</em>,
                  berpindah antar-board lewat sidebar dalam-kanvas, lengkap
                  dengan simulasi aturan 3-board aktif paket Free &amp; upgrade
                  instan.
                </p>
              </div>

              <div className="p-6 rounded-2xl border border-slate-200 bg-[#fbfaf8]">
                <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center mb-4">
                  <Layers className="w-5 h-5" />
                </div>
                <h3 className="font-bold text-base">
                  Infinite Canvas &amp; Smart Tools
                </h3>
                <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                  Sticky Notes dengan voting, Shapes, Text, Freehand Pen,
                  Smart Connectors yang mengikuti objek otomatis, Frames
                  auto-parenting, Mode Presentasi, dan Undo/Redo lokal.
                </p>
              </div>

              <div
                id="sharing"
                className="p-6 rounded-2xl border border-slate-200 bg-[#fbfaf8]"
              >
                <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center mb-4">
                  <Share2 className="w-5 h-5" />
                </div>
                <h3 className="font-bold text-base">
                  Visitor, Guest &amp; Live Multiplayer
                </h3>
                <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                  Bagikan board via link publik untuk <em>Visitor</em> anonim
                  (View / Comment / Edit), undang email spesifik, proses{" "}
                  <em>Request Edit Access</em>, timer sinkron, &amp;{" "}
                  <em>Private Mode</em>.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Templates Showcase */}
        <section id="templates" className="py-16 px-6">
          <div className="max-w-6xl mx-auto">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-4">
              <div>
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                  Mulai cepat dengan Template
                </h2>
                <p className="text-sm text-slate-500 mt-1">
                  Klik salah satu template untuk langsung membuat board lengkap
                  dengan kerangka kerja visual.
                </p>
              </div>
              <Link
                href={isLoggedIn ? "/dashboard" : "/login?mode=signup"}
                className="text-sm font-semibold text-indigo-600 hover:underline inline-flex items-center gap-1"
              >
                Buka Semua di Dashboard
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {BOARD_TEMPLATES.map((tpl) => (
                <Link
                  key={tpl.key}
                  href={
                    isLoggedIn
                      ? `/board/new?template=${tpl.key}`
                      : `/login?mode=signup&next=${encodeURIComponent(`/board/new?template=${tpl.key}`)}`
                  }
                  className="group rounded-2xl border border-slate-200 bg-white p-4 hover:border-indigo-400 hover:shadow-md transition flex flex-col justify-between"
                >
                  <div>
                    <div
                      className="h-24 rounded-xl flex items-center justify-center text-3xl mb-3 border border-black/5"
                      style={{ backgroundColor: tpl.accent }}
                    >
                      {tpl.badge}
                    </div>
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600">
                      {tpl.category}
                    </span>
                    <h3 className="font-bold text-sm text-slate-900 mt-0.5 group-hover:text-indigo-600 transition">
                      {tpl.name}
                    </h3>
                    <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                      {tpl.description}
                    </p>
                  </div>
                  <span className="mt-4 text-xs font-semibold text-slate-700 group-hover:text-indigo-600 inline-flex items-center gap-1">
                    Gunakan Template
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#e6e6e6] bg-white py-8 px-6 text-xs text-[#656b81]">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <MiroBrandLogo size="sm" showWordmark />
            <span>— The Innovation Workspace</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1">
              <Users className="w-3.5 h-3.5" /> Multi-Team &amp; Spaces
            </span>
            <span className="inline-flex items-center gap-1">
              <Globe className="w-3.5 h-3.5" /> Public Visitor Links
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
