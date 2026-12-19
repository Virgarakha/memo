"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import MiroBrandLogo from "@/components/brand/MiroBrandLogo";
import {
  ArrowLeft,
  ArrowUpRight,
  Compass,
  Copy,
  Eye,
  Globe,
  Layers,
  LayoutTemplate,
  Loader2,
  Search,
  Sparkles,
  X,
} from "lucide-react";

export interface ExploreEntry {
  id: string;
  kind: "template" | "board" | "starter";
  title: string;
  description: string;
  category: string;
  creatorName: string;
  thumbnailAccent: string;
  thumbnailUrl: string | null;
  widgetCount: number;
  downloadsCount: number;
  updatedAt: string;
  embedBoardId: string | null;
}

interface ExploreHubClientProps {
  entries: ExploreEntry[];
  isLoggedIn: boolean;
}

export default function ExploreHubClient({
  entries,
  isLoggedIn,
}: ExploreHubClientProps) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [kindFilter, setKindFilter] = useState<"all" | "templates" | "boards">(
    "all"
  );
  const [categoryFilter, setCategoryFilter] = useState<string>("All");
  const [sortBy, setSortBy] = useState<"popular" | "newest">("popular");
  const [previewEntry, setPreviewEntry] = useState<ExploreEntry | null>(null);
  const [duplicatingKey, setDuplicatingKey] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const categories = useMemo(() => {
    const set = new Set<string>(["All"]);
    for (const e of entries) {
      if (e.category.trim()) set.add(e.category.trim());
    }
    return Array.from(set).slice(0, 12);
  }, [entries]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = entries.filter((item) => {
      if (kindFilter === "templates" && item.kind === "board") return false;
      if (kindFilter === "boards" && item.kind !== "board") return false;
      if (categoryFilter !== "All" && item.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.creatorName.toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === "popular") {
        const diff = b.downloadsCount - a.downloadsCount;
        if (diff !== 0) return diff;
        return b.widgetCount - a.widgetCount;
      }
      return (
        new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      );
    });
  }, [entries, search, kindFilter, categoryFilter, sortBy]);

  async function handleDuplicate(entry: ExploreEntry) {
    if (!isLoggedIn) {
      router.push(`/login?next=${encodeURIComponent("/explore")}`);
      return;
    }
    const key = `${entry.kind}:${entry.id}`;
    setDuplicatingKey(key);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/explore/duplicate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: entry.kind,
          sourceId: entry.id,
        }),
      });
      const json = (await res.json()) as { boardId?: string; error?: string };
      if (!res.ok || !json.boardId) {
        throw new Error(json.error || "Could not duplicate this item.");
      }
      router.push(`/board/${json.boardId}`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to duplicate board."
      );
      setDuplicatingKey(null);
    }
  }

  return (
    <div className="min-h-screen bg-[#fbfaf7] text-[#191812] flex flex-col">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-[#fbfaf7]/92 backdrop-blur-md border-b border-[#e6e5e0]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link href="/" className="shrink-0 flex items-center">
              <MiroBrandLogo size="sm" />
            </Link>
            <span className="h-5 w-px bg-[#e0dfd9]" />
            <span className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[#191812] truncate">
              <Compass className="w-4 h-4 text-[#3859ff] shrink-0" />
              <span>Community Explore</span>
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href={isLoggedIn ? "/dashboard" : "/"}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-[9px] border border-[#dededc] bg-white hover:bg-[#f4f4f1] text-[13px] font-medium text-[#191812] transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {isLoggedIn ? "My Workspace" : "Home"}
              </span>
            </Link>
            {isLoggedIn ? (
              <Link
                href="/board/new"
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-[9px] bg-[#3859ff] hover:bg-[#314cd9] text-white text-[13px] font-semibold transition"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>New Board</span>
              </Link>
            ) : (
              <Link
                href="/login?next=/explore"
                className="inline-flex items-center h-9 px-3.5 rounded-[9px] bg-[#3859ff] hover:bg-[#314cd9] text-white text-[13px] font-semibold transition"
              >
                Sign in free
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-7">
        {/* Hero Header */}
        <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pb-6 border-b border-[#e8e7e2]">
          <div className="space-y-2 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#fde050]/45 border border-[#e7cc42] text-[11px] font-semibold text-[#191812]">
              <Globe className="w-3 h-3" />
              Open-Source Visual Knowledge Hub
            </span>
            <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-[#191812]">
              Explore community boards &amp; templates
            </h1>
            <p className="text-[14.5px] text-[#5c5b55] leading-relaxed">
              Browse real product blueprints, architecture diagrams, sprint
              rituals, and public Memo boards. Inspect live interactive previews
              and duplicate any canvas directly into your workspace in one
              click.
            </p>
          </div>

          {/* Search Input */}
          <div className="w-full lg:w-[360px] shrink-0">
            <div className="relative">
              <Search className="w-4 h-4 text-[#7c7b74] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search templates, architecture, roadmaps..."
                className="w-full h-11 pl-10 pr-4 rounded-xl bg-white border border-[#dededc] text-[13.5px] text-[#191812] placeholder:text-[#8e8d86] focus:outline-none focus:border-[#3859ff] shadow-[0_1px_2px_rgba(25,24,18,0.04)]"
              />
            </div>
          </div>
        </section>

        {/* Filter Bar */}
        <section className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            {/* Kind Switch */}
            <div className="inline-flex p-1 rounded-[10px] bg-[#efefeb] border border-[#e4e3de]">
              {(
                [
                  { id: "all", label: "All" },
                  { id: "templates", label: "Templates" },
                  { id: "boards", label: "Public Boards" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setKindFilter(tab.id)}
                  className={`h-7 px-3 rounded-[7px] text-[12px] font-semibold transition cursor-pointer ${
                    kindFilter === tab.id
                      ? "bg-white text-[#191812] shadow-2xs"
                      : "text-[#63625c] hover:text-[#191812]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <span className="hidden sm:inline-block h-5 w-px bg-[#e2e1dc] mx-1" />

            {/* Category Pills */}
            <div className="flex items-center gap-1.5 flex-wrap">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`h-8 px-3 rounded-full text-[12px] font-medium border transition cursor-pointer ${
                    categoryFilter === cat
                      ? "bg-[#191812] text-white border-[#191812]"
                      : "bg-white text-[#52514b] border-[#e2e1dc] hover:border-[#bdbcb5]"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Sort */}
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-[12px] text-[#75746e]">
              {filtered.length} {filtered.length === 1 ? "item" : "items"}
            </span>
            <select
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as "popular" | "newest")
              }
              aria-label="Sort community items"
              className="h-8 px-2.5 rounded-[8px] bg-white border border-[#dededc] text-[12px] font-medium text-[#191812] focus:outline-none focus:border-[#3859ff] cursor-pointer"
            >
              <option value="popular">Most Popular</option>
              <option value="newest">Recently Updated</option>
            </select>
          </div>
        </section>

        {errorMsg && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-[13px] text-rose-700 flex items-center justify-between gap-2">
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              className="text-rose-500 hover:text-rose-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Gallery Grid */}
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#d8d7d0] bg-white p-12 text-center space-y-2">
            <LayoutTemplate className="w-8 h-8 text-[#9a9991] mx-auto" />
            <p className="text-[15px] font-semibold text-[#191812]">
              No matching boards or templates
            </p>
            <p className="text-[13px] text-[#6d6c66]">
              Try clearing your search filter or switch to another category.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map((entry) => {
              const dupKey = `${entry.kind}:${entry.id}`;
              const isDuplicating = duplicatingKey === dupKey;
              return (
                <article
                  key={dupKey}
                  className="group rounded-2xl bg-white border border-[#e5e4df] hover:border-[#c8c7c0] hover:shadow-[0_12px_28px_rgba(25,24,18,0.07)] transition-all overflow-hidden flex flex-col"
                >
                  {/* Visual Cover */}
                  <div
                    className="relative h-44 border-b border-[#ecebe6] overflow-hidden cursor-pointer"
                    onClick={() => setPreviewEntry(entry)}
                    style={{
                      backgroundColor: entry.thumbnailAccent || "#f4f4f1",
                    }}
                  >
                    {entry.thumbnailUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={entry.thumbnailUrl}
                        alt={entry.title}
                        className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                      />
                    ) : (
                      <div
                        className="w-full h-full p-4 flex flex-col justify-between relative"
                        style={{
                          backgroundImage:
                            "radial-gradient(rgba(25,24,18,0.12) 1px, transparent 1px)",
                          backgroundSize: "16px 16px",
                        }}
                      >
                        <div className="flex items-center justify-between">
                          <span className="px-2 py-0.5 rounded-md bg-white/92 backdrop-blur-xs border border-black/8 text-[10.5px] font-semibold text-[#191812]">
                            {entry.kind === "board"
                              ? "Live Public Board"
                              : entry.kind === "starter"
                                ? "Official Starter"
                                : "Community Template"}
                          </span>
                        </div>

                        {/* Minimal canvas wireframe silhouette */}
                        <div className="grid grid-cols-3 gap-2 my-auto px-2 opacity-90">
                          <div className="h-14 rounded-lg bg-white/92 border border-black/8 shadow-2xs p-2 space-y-1.5">
                            <div className="h-2 w-10 rounded-full bg-[#191812]/20" />
                            <div className="h-1.5 w-full rounded-full bg-[#191812]/10" />
                            <div className="h-1.5 w-2/3 rounded-full bg-[#191812]/10" />
                          </div>
                          <div className="h-14 rounded-lg bg-[#fff9b1]/95 border border-black/8 shadow-2xs p-2 space-y-1.5">
                            <div className="h-2 w-8 rounded-full bg-[#191812]/25" />
                            <div className="h-1.5 w-full rounded-full bg-[#191812]/12" />
                          </div>
                          <div className="h-14 rounded-lg bg-white/92 border border-black/8 shadow-2xs p-2 space-y-1.5">
                            <div className="h-2 w-12 rounded-full bg-[#3859ff]/35" />
                            <div className="h-1.5 w-4/5 rounded-full bg-[#191812]/10" />
                          </div>
                        </div>

                        <div className="flex items-center justify-between text-[11px] font-medium text-[#191812]/70">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/85">
                            <Layers className="w-3 h-3" />
                            {entry.widgetCount} items
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Hover Preview Pill */}
                    <div className="absolute inset-0 bg-[#191812]/0 group-hover:bg-[#191812]/12 transition flex items-center justify-center opacity-0 group-hover:opacity-100">
                      <span className="h-8 px-3 rounded-full bg-white/95 text-[#191812] text-[12px] font-semibold shadow-md inline-flex items-center gap-1.5">
                        <Eye className="w-3.5 h-3.5" />
                        {entry.embedBoardId ? "Interactive Preview" : "Inspect"}
                      </span>
                    </div>
                  </div>

                  {/* Card Body */}
                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2 py-0.5 rounded-full bg-[#f3f3ef] text-[#575650] text-[10.5px] font-semibold">
                          {entry.category}
                        </span>
                        <span className="text-[11px] text-[#7c7b74] tabular-nums">
                          {entry.downloadsCount > 0
                            ? `${entry.downloadsCount} clones`
                            : `${entry.widgetCount} objects`}
                        </span>
                      </div>

                      <h2 className="text-[15.5px] font-bold text-[#191812] leading-snug line-clamp-1">
                        {entry.title}
                      </h2>
                      <p className="text-[12.5px] text-[#63625c] leading-relaxed line-clamp-2">
                        {entry.description ||
                          "Interactive collaborative workspace template ready to customize."}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-[#f0efe9] flex items-center justify-between gap-2">
                      <span className="text-[11.5px] text-[#75746e] truncate">
                        by{" "}
                        <strong className="font-semibold text-[#3f3e39]">
                          {entry.creatorName}
                        </strong>
                      </span>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {entry.embedBoardId && (
                          <button
                            type="button"
                            onClick={() => setPreviewEntry(entry)}
                            title="Open live interactive preview"
                            className="h-8 px-2.5 rounded-[8px] border border-[#dededc] hover:bg-[#f4f4f1] text-[#191812] text-[12px] font-medium inline-flex items-center gap-1 transition cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Preview</span>
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={isDuplicating}
                          onClick={() => void handleDuplicate(entry)}
                          className="h-8 px-3 rounded-[8px] bg-[#3859ff] hover:bg-[#314cd9] disabled:opacity-60 text-white text-[12px] font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
                        >
                          {isDuplicating ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>Use</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* Interactive Live Preview Modal */}
      <AnimatePresence>
        {previewEntry && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setPreviewEntry(null)}
              className="absolute inset-0 bg-[#191812]/55 backdrop-blur-xs"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.16 }}
              className="relative z-10 w-full max-w-5xl max-h-[90dvh] rounded-2xl bg-white border border-[#e2e1dc] shadow-2xl overflow-hidden flex flex-col"
            >
              {/* Modal Header */}
              <div className="px-5 py-3.5 border-b border-[#ecebe6] flex items-center justify-between gap-3 bg-[#fbfaf7]">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-full bg-[#eef2ff] text-[#3859ff] text-[10.5px] font-semibold">
                      {previewEntry.category}
                    </span>
                    <span className="text-[11.5px] text-[#75746e]">
                      by {previewEntry.creatorName}
                    </span>
                  </div>
                  <h3 className="text-[16px] font-bold text-[#191812] truncate mt-0.5">
                    {previewEntry.title}
                  </h3>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {previewEntry.embedBoardId && (
                    <Link
                      href={`/board/${previewEntry.embedBoardId}`}
                      target="_blank"
                      className="h-9 px-3 rounded-[9px] border border-[#dededc] bg-white hover:bg-[#f4f4f1] text-[12.5px] font-medium text-[#191812] inline-flex items-center gap-1.5 transition"
                    >
                      <span>Open Full</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </Link>
                  )}
                  <button
                    type="button"
                    disabled={
                      duplicatingKey ===
                      `${previewEntry.kind}:${previewEntry.id}`
                    }
                    onClick={() => void handleDuplicate(previewEntry)}
                    className="h-9 px-4 rounded-[9px] bg-[#3859ff] hover:bg-[#314cd9] disabled:opacity-60 text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
                  >
                    {duplicatingKey ===
                    `${previewEntry.kind}:${previewEntry.id}` ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>Duplicate to Workspace</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewEntry(null)}
                    aria-label="Close preview"
                    className="w-9 h-9 rounded-[9px] hover:bg-[#ecebe6] flex items-center justify-center text-[#5c5b55] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Preview Stage */}
              <div className="flex-1 bg-[#f4f4f1] min-h-[380px] sm:min-h-[520px] flex flex-col">
                {previewEntry.embedBoardId ? (
                  <iframe
                    src={`/embed/${previewEntry.embedBoardId}`}
                    title={`Interactive preview of ${previewEntry.title}`}
                    className="w-full flex-1 min-h-[420px] sm:min-h-[540px] border-0 bg-white"
                  />
                ) : (
                  <div className="flex-1 p-6 sm:p-10 flex flex-col items-center justify-center text-center gap-4">
                    {previewEntry.thumbnailUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={previewEntry.thumbnailUrl}
                        alt={previewEntry.title}
                        className="max-h-[340px] rounded-xl border border-[#e0dfd9] shadow-md object-contain bg-white"
                      />
                    ) : (
                      <div
                        className="w-full max-w-lg h-56 rounded-2xl border border-black/10 flex flex-col items-center justify-center gap-2 p-6 shadow-xs"
                        style={{
                          backgroundColor:
                            previewEntry.thumbnailAccent || "#eef2ff",
                          backgroundImage:
                            "radial-gradient(rgba(25,24,18,0.12) 1px, transparent 1px)",
                          backgroundSize: "16px 16px",
                        }}
                      >
                        <LayoutTemplate className="w-10 h-10 text-[#191812]/60" />
                        <p className="text-[14px] font-semibold text-[#191812]">
                          {previewEntry.widgetCount} pre-arranged canvas objects
                        </p>
                      </div>
                    )}
                    <p className="max-w-xl text-[13.5px] text-[#52514b] leading-relaxed">
                      {previewEntry.description}
                    </p>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
