import Link from "next/link";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { BOARD_TEMPLATES } from "@/lib/templates";
import MiroBrandLogo from "@/components/brand/MiroBrandLogo";
import InteractiveHeroCanvas from "@/components/landing/InteractiveHeroCanvas";
import { ArrowRight } from "lucide-react";

function TemplateSchematic({ templateKey }: { templateKey: string }) {
  if (templateKey === "kanban") {
    return (
      <div className="w-full h-full p-3 grid grid-cols-3 gap-2">
        {[2, 1, 2].map((rows, colIdx) => (
          <div
            key={colIdx}
            className="rounded-[5px] border border-[#e5e5e2] bg-[#fafaf9] p-1.5 space-y-1.5"
          >
            <div className="h-1.5 w-8 rounded-xs bg-[#d4d4d0]" />
            {Array.from({ length: rows }).map((_, rIdx) => (
              <div
                key={rIdx}
                className="h-4 rounded-[3px] bg-white border border-[#e5e5e2]"
              />
            ))}
          </div>
        ))}
      </div>
    );
  }

  if (templateKey === "flowchart") {
    return (
      <svg viewBox="0 0 160 76" className="w-full h-full" fill="none">
        <rect
          x="14"
          y="26"
          width="34"
          height="22"
          rx="11"
          fill="#ffffff"
          stroke="#1c1c1e"
          strokeWidth="1.25"
        />
        <polygon
          points="80,18 98,37 80,56 62,37"
          fill="#eef2ff"
          stroke="#4262ff"
          strokeWidth="1.25"
        />
        <rect
          x="112"
          y="14"
          width="34"
          height="18"
          rx="4"
          fill="#ffffff"
          stroke="#1c1c1e"
          strokeWidth="1.25"
        />
        <rect
          x="112"
          y="42"
          width="34"
          height="18"
          rx="4"
          fill="#ffffff"
          stroke="#1c1c1e"
          strokeWidth="1.25"
        />
        <path
          d="M48 37H62M98 37H105V23H112M98 37H105V51H112"
          stroke="#8e8e93"
          strokeWidth="1.2"
        />
      </svg>
    );
  }

  if (templateKey === "brainstorm" || templateKey === "retro") {
    return (
      <div className="w-full h-full p-3 grid grid-cols-3 gap-2 items-center">
        <div className="h-11 rounded-[4px] bg-[#fff6b3] border border-[#e8dc84]" />
        <div className="h-11 rounded-[4px] bg-[#dcfce7] border border-[#b8ebc9]" />
        <div className="h-11 rounded-[4px] bg-[#e0e7ff] border border-[#c7d2fe]" />
      </div>
    );
  }

  return (
    <div
      className="w-full h-full"
      style={{
        backgroundImage:
          "radial-gradient(rgba(28, 28, 30, 0.16) 1px, transparent 1px)",
        backgroundSize: "12px 12px",
      }}
    />
  );
}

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
    <div className="min-h-screen bg-[#fbfaf8] text-[#1c1c1e] flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-[#fbfaf8]/92 backdrop-blur-md border-b border-[#e6e6e3]">
        <div className="max-w-6xl mx-auto px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-8">
            <Link href="/" className="flex items-center">
              <MiroBrandLogo size="sm" showWordmark />
            </Link>
            <nav className="hidden md:flex items-center gap-6 text-[13.5px] text-[#656871]">
              <a href="#capabilities" className="hover:text-[#1c1c1e] transition">
                Capabilities
              </a>
              <a href="#templates" className="hover:text-[#1c1c1e] transition">
                Templates
              </a>
              <a
                href="https://github.com/Virgarakha/memo"
                target="_blank"
                rel="noreferrer"
                className="hover:text-[#1c1c1e] transition"
              >
                GitHub
              </a>
            </nav>
          </div>

          <div className="flex items-center gap-2">
            {isLoggedIn ? (
              <>
                <Link
                  href="/board/new"
                  className="hidden sm:inline-flex items-center h-8 px-3 rounded-[7px] border border-[#e2e2df] bg-white hover:bg-[#f4f4f2] text-[13px] font-medium text-[#1c1c1e] transition"
                >
                  New board
                </Link>
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-[7px] bg-[#4262ff] hover:bg-[#3353ef] text-white text-[13px] font-medium transition"
                >
                  Open workspace
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="h-8 px-3 rounded-[7px] inline-flex items-center text-[13px] font-medium text-[#1c1c1e] hover:bg-[#f1f1ee] transition"
                >
                  Sign in
                </Link>
                <Link
                  href="/login?mode=signup"
                  className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-[7px] bg-[#4262ff] hover:bg-[#3353ef] text-white text-[13px] font-medium transition"
                >
                  Get started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Editorial Left-Aligned Hero + Live Interactive Canvas */}
        <section className="pt-14 pb-16 px-6">
          <div className="max-w-6xl mx-auto">
            <div className="max-w-2xl">
              <p className="text-[12.5px] font-mono text-[#6e6e73] mb-3">
                Open-source visual workspace · Next.js &amp; Supabase Realtime
              </p>
              <h1 className="font-miro-display text-3xl sm:text-[46px] font-bold tracking-[-0.025em] text-[#1c1c1e] leading-[1.1]">
                Think, diagram, and ship on one shared canvas.
              </h1>
              <p className="mt-4 text-[15.5px] text-[#555861] leading-relaxed">
                An infinite whiteboard built for engineering and product teams—with
                live cursors, Mermaid &amp; SQL-to-ERD diagrams, sticky clustering,
                offline sync, and bring-your-own-key AI.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-2.5">
                <Link
                  href={isLoggedIn ? "/dashboard" : "/login?mode=signup"}
                  className="inline-flex items-center gap-1.5 h-9.5 px-4 rounded-[8px] bg-[#4262ff] hover:bg-[#3353ef] text-white font-medium text-[13.5px] transition"
                >
                  {isLoggedIn ? "Open workspace" : "Start a board"}
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                {!isLoggedIn && (
                  <Link
                    href="/login"
                    className="inline-flex items-center gap-2 h-9.5 px-4 rounded-[8px] bg-white hover:bg-[#f4f4f2] border border-[#dcdcd8] text-[#1c1c1e] font-medium text-[13.5px] transition"
                  >
                    <svg
                      width="15"
                      height="15"
                      viewBox="0 0 48 48"
                      aria-hidden="true"
                    >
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
                    <span>Continue with Google</span>
                  </Link>
                )}
              </div>
            </div>

            <div className="mt-10">
              <InteractiveHeroCanvas />
            </div>
          </div>
        </section>

        {/* Architectural Hairline Capabilities Grid */}
        <section
          id="capabilities"
          className="py-14 px-6 bg-white border-y border-[#e6e6e3]"
        >
          <div className="max-w-6xl mx-auto">
            <div className="max-w-xl mb-8">
              <h2 className="text-xl sm:text-2xl font-semibold tracking-[-0.015em] text-[#1c1c1e]">
                Built like a desktop tool, shared like a link
              </h2>
              <p className="text-[14px] text-[#656871] mt-1.5">
                Every primitive is stored in Postgres with row-level security and
                streamed over WebSockets.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 border-t border-l border-[#e6e6e3]">
              {[
                {
                  title: "Diagramming & SQL-to-ERD",
                  desc: "Two-way Mermaid editor, quick-connect flowchart shapes, and one-click ERD generation from SQL or Prisma schemas.",
                },
                {
                  title: "Multiplayer & Cursor Chat",
                  desc: "Low-latency presence cursors, slash cursor chat (/), reaction stamps, voice huddles, and screen sharing.",
                },
                {
                  title: "Bring Your Own AI Key",
                  desc: "Connect Gemini, OpenAI, OpenRouter, or local Ollama directly from your browser without vendor lock-in.",
                },
                {
                  title: "Frames, Layers & Slides",
                  desc: "Figma-style auto-parenting frames, layer tree management, and connected presentation paths.",
                },
                {
                  title: "Live GitHub README SVG",
                  desc: "Embed any public board as a live vector SVG diagram inside repository documentation.",
                },
                {
                  title: "Offline Outbox Sync",
                  desc: "Keep editing through connection drops; mutations queue locally and flush automatically when back online.",
                },
              ].map((item) => (
                <div
                  key={item.title}
                  className="p-6 border-r border-b border-[#e6e6e3]"
                >
                  <h3 className="text-[14.5px] font-semibold text-[#1c1c1e]">
                    {item.title}
                  </h3>
                  <p className="text-[13.5px] text-[#656871] mt-1.5 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Clean Vector Templates Grid */}
        <section id="templates" className="py-14 px-6">
          <div className="max-w-6xl mx-auto">
            <div className="flex items-end justify-between mb-6 gap-4">
              <div>
                <h2 className="text-xl sm:text-2xl font-semibold tracking-[-0.015em] text-[#1c1c1e]">
                  Templates
                </h2>
                <p className="text-[14px] text-[#656871] mt-1">
                  Start from a structured canvas layout.
                </p>
              </div>
              <Link
                href={isLoggedIn ? "/dashboard" : "/login?mode=signup"}
                className="text-[13px] font-medium text-[#4262ff] hover:underline inline-flex items-center gap-1"
              >
                All templates
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
              {BOARD_TEMPLATES.map((tpl) => (
                <Link
                  key={tpl.key}
                  href={
                    isLoggedIn
                      ? `/board/new?template=${tpl.key}`
                      : `/login?mode=signup&next=${encodeURIComponent(`/board/new?template=${tpl.key}`)}`
                  }
                  className="group rounded-[10px] border border-[#e4e4e0] bg-white p-3 hover:border-[#b8b8b2] transition flex flex-col justify-between"
                >
                  <div>
                    <div className="h-20 rounded-[6px] bg-[#fafaf9] border border-[#ecece9] mb-3 overflow-hidden">
                      <TemplateSchematic templateKey={tpl.key} />
                    </div>
                    <p className="text-[11.5px] text-[#6e6e73]">
                      {tpl.category}
                    </p>
                    <h3 className="font-semibold text-[13.5px] text-[#1c1c1e] mt-0.5 group-hover:text-[#4262ff] transition">
                      {tpl.name}
                    </h3>
                    <p className="text-[12px] text-[#656871] mt-1 line-clamp-2 leading-snug">
                      {tpl.description}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#e6e6e3] bg-white py-6 px-6 text-[12.5px] text-[#6e6e73]">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <MiroBrandLogo size="sm" showWordmark />
            <span>· Open-source collaborative workspace</span>
          </div>
          <div className="flex items-center gap-5">
            <Link href="/dashboard" className="hover:text-[#1c1c1e] transition">
              Workspace
            </Link>
            <a
              href="https://github.com/Virgarakha/memo"
              target="_blank"
              rel="noreferrer"
              className="hover:text-[#1c1c1e] transition"
            >
              Source code
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
