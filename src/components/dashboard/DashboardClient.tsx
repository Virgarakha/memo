"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { createClient } from "@/lib/supabase/client";
import { copyTextSafe, generateUuid } from "@/lib/id";
import { BOARD_TEMPLATES } from "@/lib/templates";
import {
  cloneTemplateWidgetsForBoard,
  formatRupiah,
  parsePortableTemplateJson,
} from "@/lib/plans-and-templates";
import MiroBrandLogo from "@/components/brand/MiroBrandLogo";
import PricingPlansModal from "@/components/pricing/PricingPlansModal";
import PublishTemplateModal from "@/components/templates/PublishTemplateModal";
import BuyTemplateModal from "@/components/templates/BuyTemplateModal";
import NotificationBell from "@/components/notifications/NotificationBell";
import TeamMembersModal from "@/components/dashboard/TeamMembersModal";
import CreatorPayoutModal from "@/components/payments/CreatorPayoutModal";
import type {
  Board,
  CanvasWidget,
  MarketplaceTemplate,
  PaymentOrder,
  PlanTier,
  Profile,
  Space,
  Team,
} from "@/types/memo";
import {
  ArchiveRestore,
  Building2,
  Check,
  ChevronDown,
  Command,
  Copy,
  Crown,
  Download,
  FolderPlus,
  Globe,
  Home,
  Layers,
  LayoutTemplate,
  Loader2,
  Lock,
  LogOut,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Share2,
  Sparkles,
  Star,
  Trash2,
  Upload,
  Users,
  Wallet,
  X,
} from "lucide-react";

interface DashboardClientProps {
  initialProfile: Profile;
  initialTeams: Team[];
  initialSpaces: Space[];
  initialBoards: Board[];
  initialGuestBoards: Board[];
  initialStarredIds: string[];
  initialMarketplaceTemplates: MarketplaceTemplate[];
  initialPurchasedTemplateIds: string[];
  highlightedTemplateId?: string | null;
}

type NavFilter =
  | { type: "home" }
  | { type: "templates" }
  | { type: "starred" }
  | { type: "shared" }
  | { type: "trash" }
  | { type: "space"; spaceId: string };

const SPACE_ICONS = ["🚀", "💡", "📐", "🎯", "⚡", "🧩", "📊", "🛠️"];

export default function DashboardClient({
  initialProfile,
  initialTeams,
  initialSpaces,
  initialBoards,
  initialGuestBoards,
  initialStarredIds,
  initialMarketplaceTemplates,
  initialPurchasedTemplateIds,
  highlightedTemplateId,
}: DashboardClientProps) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const importTemplateInputRef = useRef<HTMLInputElement | null>(null);

  const [profile, setProfile] = useState<Profile>(initialProfile);
  const [teams, setTeams] = useState<Team[]>(initialTeams);
  const [activeTeamId, setActiveTeamId] = useState<string>(
    initialTeams[0]?.id ?? ""
  );
  const [spaces, setSpaces] = useState<Space[]>(initialSpaces);
  const [boards, setBoards] = useState<Board[]>(initialBoards);
  const [guestBoards] = useState<Board[]>(initialGuestBoards);
  const [starredIds, setStarredIds] = useState<Set<string>>(
    () => new Set(initialStarredIds)
  );

  // Marketplace Templates & Purchases State
  const [marketplaceTemplates, setMarketplaceTemplates] = useState<
    MarketplaceTemplate[]
  >(initialMarketplaceTemplates);
  const [purchasedIds, setPurchasedIds] = useState<Set<string>>(
    () => new Set(initialPurchasedTemplateIds)
  );
  const [templatePriceFilter, setTemplatePriceFilter] = useState<
    "all" | "free" | "paid" | "mine"
  >("all");

  const [nav, setNav] = useState<NavFilter>(() =>
    highlightedTemplateId ? { type: "templates" } : { type: "home" }
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [teamMenuOpen, setTeamMenuOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [creatingKey, setCreatingKey] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Modals
  const [showPricingModal, setShowPricingModal] = useState(false);
  const [pricingHighlightReason, setPricingHighlightReason] = useState<
    string | null
  >(null);
  const [publishModalTarget, setPublishModalTarget] = useState<{
    board: Board;
    existingTemplate?: MarketplaceTemplate | null;
  } | null>(null);
  const [buyModalTemplate, setBuyModalTemplate] =
    useState<MarketplaceTemplate | null>(null);

  const [showOnboarding, setShowOnboarding] = useState(
    !initialProfile.onboarding_completed
  );
  const [onboardRole, setOnboardRole] = useState("Product & PM");
  const [onboardUseCase, setOnboardUseCase] = useState(
    "System Architecture & Flows"
  );

  const [showNewSpaceModal, setShowNewSpaceModal] = useState(false);
  const [newSpaceName, setNewSpaceName] = useState("");
  const [newSpaceDesc, setNewSpaceDesc] = useState("");
  const [newSpaceIcon, setNewSpaceIcon] = useState("🚀");

  const [showNewTeamModal, setShowNewTeamModal] = useState(false);
  const [newTeamName, setNewTeamName] = useState("");
  const [showTeamMembersModal, setShowTeamMembersModal] = useState(false);
  const [showCreatorPayoutModal, setShowCreatorPayoutModal] = useState(false);

  // Auto-verify payment order when returning from hosted Midtrans Snap / Stripe Checkout URL (?verify_order=<uuid>)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const verifyOrderId = params.get("verify_order");
    if (!verifyOrderId) return;

    let cancelled = false;
    async function verifyReturnedOrder(orderId: string) {
      try {
        const res = await fetch("/api/payments/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderId }),
        });
        const data = (await res.json()) as {
          paid?: boolean;
          order?: PaymentOrder;
        };
        if (!cancelled && data.paid && data.order) {
          const settled = data.order;
          if (
            settled.order_type === "plan_subscription" &&
            settled.team_id &&
            settled.target_plan
          ) {
            setTeams((prev) =>
              prev.map((t) =>
                t.id === settled.team_id
                  ? { ...t, plan: settled.target_plan! }
                  : t
              )
            );
            setToastMsg(
              `Pembayaran berhasil! Paket ${settled.target_plan.toUpperCase()} telah aktif ✓`
            );
          } else if (
            settled.order_type === "template_purchase" &&
            settled.template_id
          ) {
            setPurchasedIds((prev) => new Set([...prev, settled.template_id!]));
            setToastMsg(
              `Pembayaran template "${settled.template_title}" berhasil diverifikasi ✓`
            );
          }
          window.history.replaceState({}, "", window.location.pathname);
        }
      } catch {
        // Ignore transient network errors
      }
    }

    void verifyReturnedOrder(verifyOrderId);
    return () => {
      cancelled = true;
    };
  }, []);

  // Card menus & inline rename
  const [openMenuBoardId, setOpenMenuBoardId] = useState<string | null>(null);
  const [renamingBoardId, setRenamingBoardId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState("");

  function showToast(msg: string) {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((cur) => (cur === msg ? null : cur));
    }, 3200);
  }

  // Global Cmd+K / Ctrl+K shortcut
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const activeTeam = useMemo(
    () => teams.find((t) => t.id === activeTeamId) ?? teams[0],
    [teams, activeTeamId]
  );

  const activePlan = (activeTeam?.plan || "free") as PlanTier;

  const teamSpaces = useMemo(
    () => spaces.filter((s) => s.team_id === activeTeam?.id),
    [spaces, activeTeam]
  );

  const activeTeamBoards = useMemo(
    () =>
      boards
        .filter((b) => b.team_id === activeTeam?.id)
        .sort(
          (a, b) =>
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        ),
    [boards, activeTeam]
  );

  // Miro Free-Plan 3-Editable-Board Pool computation
  const editablePoolIds = useMemo(() => {
    const nonArchived = activeTeamBoards.filter((b) => !b.is_archived);
    if (activePlan !== "free") {
      return new Set(nonArchived.map((b) => b.id));
    }
    return new Set(nonArchived.slice(0, 3).map((b) => b.id));
  }, [activeTeamBoards, activePlan]);

  const activeNonArchivedCount = useMemo(
    () => activeTeamBoards.filter((b) => !b.is_archived).length,
    [activeTeamBoards]
  );

  const filteredBoards = useMemo(() => {
    let list: Board[] = [];
    if (nav.type === "shared") {
      list = guestBoards;
    } else if (nav.type === "trash") {
      list = activeTeamBoards.filter((b) => b.is_archived);
    } else if (nav.type === "starred") {
      list = [
        ...activeTeamBoards.filter((b) => !b.is_archived),
        ...guestBoards,
      ].filter((b) => starredIds.has(b.id));
    } else if (nav.type === "space") {
      list = activeTeamBoards.filter(
        (b) => !b.is_archived && b.space_id === nav.spaceId
      );
    } else {
      list = activeTeamBoards.filter((b) => !b.is_archived);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (b) =>
          b.title.toLowerCase().includes(q) ||
          b.description.toLowerCase().includes(q)
      );
    }
    return list;
  }, [nav, activeTeamBoards, guestBoards, starredIds, searchQuery]);

  const filteredMarketplaceTemplates = useMemo(() => {
    let list = marketplaceTemplates;
    if (templatePriceFilter === "free") {
      list = list.filter((t) => !t.is_paid);
    } else if (templatePriceFilter === "paid") {
      list = list.filter((t) => t.is_paid);
    } else if (templatePriceFilter === "mine") {
      list = list.filter((t) => t.creator_id === profile.id);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q) ||
          t.category.toLowerCase().includes(q) ||
          t.creator_name.toLowerCase().includes(q)
      );
    }
    return list;
  }, [marketplaceTemplates, templatePriceFilter, profile.id, searchQuery]);

  const highlightedTemplate = useMemo(
    () =>
      highlightedTemplateId
        ? marketplaceTemplates.find((t) => t.id === highlightedTemplateId) ??
          null
        : null,
    [highlightedTemplateId, marketplaceTemplates]
  );

  const currentSpace =
    nav.type === "space"
      ? teamSpaces.find((s) => s.id === nav.spaceId) ?? null
      : null;

  function isMarketplaceTemplateUnlocked(tpl: MarketplaceTemplate): boolean {
    if (!tpl.is_paid || tpl.price_idr <= 0) return true;
    if (tpl.creator_id === profile.id) return true;
    if (activePlan === "business") return true;
    return purchasedIds.has(tpl.id);
  }

  async function handleCompleteOnboarding(e: React.FormEvent) {
    e.preventDefault();
    setShowOnboarding(false);
    const { data } = await supabase
      .from("profiles")
      .update({
        role_title: onboardRole,
        use_case: onboardUseCase,
        onboarding_completed: true,
      })
      .eq("id", profile.id)
      .select("*")
      .single();
    if (data) setProfile(data);
  }

  async function handleCreateBoard(templateKey = "blank") {
    if (!activeTeam || creatingKey) return;
    setCreatingKey(templateKey);
    try {
      const tpl =
        BOARD_TEMPLATES.find((t) => t.key === templateKey) ??
        BOARD_TEMPLATES[0];
      const title = tpl.key === "blank" ? "Untitled Board" : `${tpl.name}`;

      const { data: newBoard, error } = await supabase
        .from("boards")
        .insert({
          team_id: activeTeam.id,
          space_id: nav.type === "space" ? nav.spaceId : null,
          owner_id: profile.id,
          title,
          description: tpl.description,
          template_key: tpl.key,
          thumbnail_accent: tpl.accent,
          background_style: "grid",
        })
        .select("*")
        .single();

      if (error || !newBoard) throw error;

      const widgets = tpl.buildWidgets(
        newBoard.id,
        profile.id,
        profile.full_name || "Creator"
      );
      if (widgets.length > 0) {
        const framesFirst = widgets.filter((w) => w.type === "frame");
        const others = widgets.filter((w) => w.type !== "frame");
        if (framesFirst.length > 0) {
          await supabase.from("board_widgets").insert(framesFirst);
        }
        if (others.length > 0) {
          await supabase.from("board_widgets").insert(others);
        }
      }

      setBoards((prev) => [newBoard, ...prev]);
      router.push(`/board/${newBoard.id}`);
    } catch (err) {
      console.error("Failed creating board:", err);
      setCreatingKey(null);
    }
  }

  async function handleUseMarketplaceTemplate(tpl: MarketplaceTemplate) {
    if (!activeTeam || creatingKey) return;

    if (!isMarketplaceTemplateUnlocked(tpl)) {
      setBuyModalTemplate(tpl);
      return;
    }

    setCreatingKey(`mkt-${tpl.id}`);
    try {
      const { data: newBoard, error } = await supabase
        .from("boards")
        .insert({
          team_id: activeTeam.id,
          space_id: nav.type === "space" ? nav.spaceId : null,
          owner_id: profile.id,
          title: tpl.title,
          description: tpl.description,
          template_key: `mkt:${tpl.id}`,
          thumbnail_accent: tpl.thumbnail_accent || "#fde047",
          background_style:
            tpl.background_style === "dots" || tpl.background_style === "blank"
              ? tpl.background_style
              : "grid",
        })
        .select("*")
        .single();

      if (error || !newBoard) throw error;

      const { framesInsert, restInsert } = cloneTemplateWidgetsForBoard(
        tpl.widgets_payload,
        newBoard.id,
        profile.id,
        profile.full_name || "Creator"
      );

      if (framesInsert.length > 0) {
        await supabase.from("board_widgets").insert(framesInsert);
      }
      if (restInsert.length > 0) {
        await supabase.from("board_widgets").insert(restInsert);
      }

      // Record unlock/download if not already in template_purchases (bumps downloads_count via DB trigger)
      if (!purchasedIds.has(tpl.id)) {
        await supabase.from("template_purchases").upsert(
          {
            template_id: tpl.id,
            buyer_id: profile.id,
            amount_idr: 0,
            payment_method:
              activePlan === "business" && tpl.is_paid
                ? "BUSINESS_PASS"
                : "FREE",
          },
          { onConflict: "template_id,buyer_id" }
        );
      }

      setBoards((prev) => [newBoard, ...prev]);
      router.push(`/board/${newBoard.id}`);
    } catch (err) {
      console.error("Failed creating board from marketplace template:", err);
      showToast("Gagal membuat board dari template.");
      setCreatingKey(null);
    }
  }

  async function handleImportTemplateFile(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !activeTeam) return;

    setCreatingKey("import-json");
    try {
      const rawText = await file.text();
      const pkg = parsePortableTemplateJson(rawText);

      const { data: newBoard, error } = await supabase
        .from("boards")
        .insert({
          team_id: activeTeam.id,
          space_id: nav.type === "space" ? nav.spaceId : null,
          owner_id: profile.id,
          title: pkg.title,
          description: pkg.description,
          template_key: "imported",
          thumbnail_accent: pkg.thumbnailAccent || "#fde047",
          background_style: pkg.backgroundStyle || "grid",
        })
        .select("*")
        .single();

      if (error || !newBoard) throw error;

      const { framesInsert, restInsert } = cloneTemplateWidgetsForBoard(
        pkg.widgets,
        newBoard.id,
        profile.id,
        profile.full_name || "Creator"
      );

      if (framesInsert.length > 0) {
        await supabase.from("board_widgets").insert(framesInsert);
      }
      if (restInsert.length > 0) {
        await supabase.from("board_widgets").insert(restInsert);
      }

      setBoards((prev) => [newBoard, ...prev]);
      router.push(`/board/${newBoard.id}`);
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : "File template .json tidak valid."
      );
      setCreatingKey(null);
    }
  }

  async function handleDeleteMarketplaceTemplate(templateId: string) {
    setMarketplaceTemplates((prev) => prev.filter((t) => t.id !== templateId));
    await supabase.from("marketplace_templates").delete().eq("id", templateId);
    showToast("Template dihapus dari Marketplace.");
  }

  async function handleDuplicateBoard(board: Board) {
    if (!activeTeam) return;
    setOpenMenuBoardId(null);
    setCreatingKey(`dup-${board.id}`);
    try {
      const { data: copyBoard, error } = await supabase
        .from("boards")
        .insert({
          team_id: activeTeam.id,
          space_id: board.space_id,
          owner_id: profile.id,
          title: `${board.title} (Copy)`,
          description: board.description,
          template_key: board.template_key,
          thumbnail_accent: board.thumbnail_accent,
          background_style: board.background_style,
        })
        .select("*")
        .single();

      if (error || !copyBoard) throw error;

      const { data: sourceWidgets } = await supabase
        .from("board_widgets")
        .select("*")
        .eq("board_id", board.id)
        .order("z_index", { ascending: true });

      if (sourceWidgets && sourceWidgets.length > 0) {
        const idMap = new Map<string, string>();
        sourceWidgets.forEach((w) => idMap.set(w.id, generateUuid()));

        const cloneRow = (w: (typeof sourceWidgets)[number]) => {
          const rawStyle = (w.style ?? {}) as CanvasWidget["style"];
          const nextStyle = { ...rawStyle };
          if (nextStyle.fromId && idMap.has(nextStyle.fromId)) {
            nextStyle.fromId = idMap.get(nextStyle.fromId)!;
          }
          if (nextStyle.toId && idMap.has(nextStyle.toId)) {
            nextStyle.toId = idMap.get(nextStyle.toId)!;
          }
          return {
            id: idMap.get(w.id)!,
            board_id: copyBoard.id,
            parent_frame_id:
              w.parent_frame_id && idMap.has(w.parent_frame_id)
                ? idMap.get(w.parent_frame_id)!
                : null,
            type: w.type,
            x: w.x,
            y: w.y,
            width: w.width,
            height: w.height,
            rotation: w.rotation,
            z_index: w.z_index,
            content: w.content,
            style: nextStyle as unknown as NonNullable<DatabaseJson>,
            is_locked: w.is_locked,
            created_by: profile.id,
            author_name: profile.full_name || w.author_name,
          };
        };

        const framesOnly = sourceWidgets
          .filter((w) => w.type === "frame")
          .map(cloneRow);
        const othersOnly = sourceWidgets
          .filter((w) => w.type !== "frame")
          .map(cloneRow);

        if (framesOnly.length > 0) {
          await supabase.from("board_widgets").insert(framesOnly);
        }
        if (othersOnly.length > 0) {
          await supabase.from("board_widgets").insert(othersOnly);
        }
      }

      setBoards((prev) => [copyBoard, ...prev]);
    } finally {
      setCreatingKey(null);
    }
  }

  type DatabaseJson = import("@/types/database").Json;

  async function handleToggleStar(boardId: string, e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    const isStarred = starredIds.has(boardId);
    setStarredIds((prev) => {
      const next = new Set(prev);
      if (isStarred) next.delete(boardId);
      else next.add(boardId);
      return next;
    });

    if (isStarred) {
      await supabase
        .from("board_stars")
        .delete()
        .eq("board_id", boardId)
        .eq("user_id", profile.id);
    } else {
      await supabase
        .from("board_stars")
        .insert({ board_id: boardId, user_id: profile.id });
    }
  }

  async function handleRenameBoard(boardId: string) {
    const trimmed = renameText.trim();
    setRenamingBoardId(null);
    if (!trimmed) return;

    setBoards((prev) =>
      prev.map((b) => (b.id === boardId ? { ...b, title: trimmed } : b))
    );
    await supabase.from("boards").update({ title: trimmed }).eq("id", boardId);
  }

  async function handleAssignSpace(boardId: string, spaceId: string | null) {
    setOpenMenuBoardId(null);
    setBoards((prev) =>
      prev.map((b) => (b.id === boardId ? { ...b, space_id: spaceId } : b))
    );
    await supabase
      .from("boards")
      .update({ space_id: spaceId })
      .eq("id", boardId);
  }

  async function handleArchiveToggle(board: Board, archive: boolean) {
    setOpenMenuBoardId(null);
    setBoards((prev) =>
      prev.map((b) => (b.id === board.id ? { ...b, is_archived: archive } : b))
    );
    await supabase
      .from("boards")
      .update({ is_archived: archive })
      .eq("id", board.id);
  }

  async function handlePermanentDelete(boardId: string) {
    setOpenMenuBoardId(null);
    setBoards((prev) => prev.filter((b) => b.id !== boardId));
    await supabase.from("boards").delete().eq("id", boardId);
  }

  async function handleCreateSpace(e: React.FormEvent) {
    e.preventDefault();
    if (!activeTeam || !newSpaceName.trim()) return;
    const { data } = await supabase
      .from("spaces")
      .insert({
        team_id: activeTeam.id,
        name: newSpaceName.trim(),
        description: newSpaceDesc.trim(),
        icon: newSpaceIcon,
        created_by: profile.id,
      })
      .select("*")
      .single();

    if (data) {
      setSpaces((prev) => [...prev, data]);
      setNav({ type: "space", spaceId: data.id });
      setNewSpaceName("");
      setNewSpaceDesc("");
      setShowNewSpaceModal(false);
    }
  }

  async function handleDeleteSpace(spaceId: string) {
    setSpaces((prev) => prev.filter((s) => s.id !== spaceId));
    setBoards((prev) =>
      prev.map((b) => (b.space_id === spaceId ? { ...b, space_id: null } : b))
    );
    if (nav.type === "space" && nav.spaceId === spaceId) {
      setNav({ type: "home" });
    }
    await supabase.from("spaces").delete().eq("id", spaceId);
  }

  async function handleCreateTeam(e: React.FormEvent) {
    e.preventDefault();
    if (!newTeamName.trim()) return;
    const { data } = await supabase
      .from("teams")
      .insert({
        name: newTeamName.trim(),
        slug: `team-${Math.random().toString(36).slice(2, 10)}`,
        owner_id: profile.id,
        plan: "free",
      })
      .select("*")
      .single();

    if (data) {
      setTeams((prev) => [...prev, data]);
      setActiveTeamId(data.id);
      setNav({ type: "home" });
      setNewTeamName("");
      setShowNewTeamModal(false);
    }
  }

  function openPricingWithReason(reason: string | null = null) {
    setPricingHighlightReason(reason);
    setShowPricingModal(true);
  }

  async function handleSignOut() {
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  function renderMarketplaceTemplateCard(tpl: MarketplaceTemplate) {
    const isMine = tpl.creator_id === profile.id;
    const isPurchased = purchasedIds.has(tpl.id);
    const unlocked = isMarketplaceTemplateUnlocked(tpl);
    const isBusy = creatingKey === `mkt-${tpl.id}`;

    return (
      <motion.div
        key={tpl.id}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 420, damping: 30 }}
        className="group rounded-[16px] bg-white border border-[#e6e6e6] hover:border-[#4262ff] hover:shadow-md transition flex flex-col justify-between overflow-hidden"
      >
        <div>
          {/* 16:10 Custom or Auto-Captured Thumbnail */}
          <div
            onClick={() => void handleUseMarketplaceTemplate(tpl)}
            style={{ backgroundColor: tpl.thumbnail_accent || "#f4f5f8" }}
            className="relative aspect-16/10 w-full border-b border-[#ecece8] overflow-hidden cursor-pointer flex items-center justify-center"
          >
            {tpl.thumbnail_url ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={tpl.thumbnail_url}
                alt={tpl.title}
                className="w-full h-full object-cover group-hover:scale-104 transition-transform duration-300"
              />
            ) : (
              <div className="flex flex-col items-center gap-1 text-[#656b81]">
                <LayoutTemplate className="w-7 h-7 text-[#4262ff]/60" />
                <span className="text-[11px] font-medium">{tpl.category}</span>
              </div>
            )}

            {/* Price / Access Status Pill */}
            <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
              {!tpl.is_paid ? (
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-600/95 text-white text-[10.5px] font-bold shadow-2xs">
                  FREE
                </span>
              ) : isMine ? (
                <span className="px-2.5 py-0.5 rounded-full bg-[#4262ff] text-white text-[10.5px] font-bold shadow-2xs">
                  {formatRupiah(tpl.price_idr)} • Milik Anda
                </span>
              ) : isPurchased ? (
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-700 text-white text-[10.5px] font-bold shadow-2xs">
                  ✓ Dibeli
                </span>
              ) : activePlan === "business" ? (
                <span className="px-2.5 py-0.5 rounded-full bg-[#ffd02f] text-[#050038] text-[10.5px] font-bold shadow-2xs">
                  Included (Business)
                </span>
              ) : (
                <span className="px-2.5 py-0.5 rounded-full bg-[#050038]/90 text-[#ffd02f] text-[10.5px] font-extrabold shadow-2xs backdrop-blur-xs">
                  {formatRupiah(tpl.price_idr)}
                </span>
              )}
            </div>

            <div className="absolute bottom-2 left-2.5 px-2 py-0.5 rounded-md bg-white/90 backdrop-blur-xs text-[10px] font-semibold text-[#1c1c1e]">
              {tpl.widget_count} komponen • {tpl.downloads_count}x dipakai
            </div>
          </div>

          <div className="p-3.5 pb-2">
            <div className="flex items-center justify-between gap-2 text-[10.5px] font-semibold text-[#656b81]">
              <span className="text-[#4262ff] truncate">{tpl.category}</span>
              <span className="truncate">oleh {tpl.creator_name}</span>
            </div>
            <h3 className="text-sm font-bold text-[#050038] mt-1 line-clamp-1">
              {tpl.title}
            </h3>
            {tpl.description && (
              <p className="text-[11.5px] text-[#656b81] mt-0.5 line-clamp-2 leading-snug">
                {tpl.description}
              </p>
            )}
          </div>
        </div>

        <div className="px-3.5 pb-3.5 pt-2 flex items-center justify-between gap-1.5">
          <button
            type="button"
            disabled={Boolean(creatingKey)}
            onClick={() => void handleUseMarketplaceTemplate(tpl)}
            className={`flex-1 py-2 px-3 rounded-[10px] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
              unlocked
                ? "bg-[#4262ff] hover:bg-[#3353ef] text-white"
                : "bg-[#050038] hover:bg-[#19135c] text-[#ffd02f]"
            }`}
          >
            {isBusy ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : unlocked ? (
              <span>Pakai Template</span>
            ) : (
              <span>Beli • {formatRupiah(tpl.price_idr)}</span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              const link = `${window.location.origin}/dashboard?template=${tpl.id}`;
              void copyTextSafe(link);
              showToast("Link template berhasil disalin ✓");
            }}
            title="Salin link template untuk dibagikan ke orang lain"
            className="p-2 rounded-[10px] border border-[#e4e6ee] hover:bg-[#f5f6fa] text-[#4a4d57] cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" />
          </button>

          {isMine && (
            <>
              <button
                type="button"
                onClick={() => {
                  const sourceBoard =
                    boards.find((b) => b.id === tpl.source_board_id) ??
                    ({
                      id: tpl.source_board_id || generateUuid(),
                      title: tpl.title,
                      description: tpl.description,
                      background_style: tpl.background_style,
                      thumbnail_accent: tpl.thumbnail_accent,
                    } as Board);
                  setPublishModalTarget({
                    board: sourceBoard,
                    existingTemplate: tpl,
                  });
                }}
                title="Edit thumbnail & harga template"
                className="p-2 rounded-[10px] border border-[#e4e6ee] hover:bg-[#f5f6fa] text-[#4262ff] cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => void handleDeleteMarketplaceTemplate(tpl.id)}
                title="Hapus template"
                className="p-2 rounded-[10px] border border-[#e4e6ee] hover:bg-rose-50 text-rose-600 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>
      </motion.div>
    );
  }

  return (
    <div className="min-h-screen flex bg-[#fbfbfb] text-[#1c1c1e]">
      {/* Hidden File Input for Portable .memo-template.json Import */}
      <input
        ref={importTemplateInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(e) => void handleImportTemplateFile(e)}
      />

      {/* Toast Notification */}
      <AnimatePresence>
        {toastMsg && (
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.96 }}
            className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl bg-[#050038] text-white text-xs font-semibold shadow-xl"
          >
            {toastMsg}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Persistent Left Sidebar (Miro Workspace Sidebar) */}
      <aside className="w-64 shrink-0 bg-white border-r border-[#e6e6e6] flex flex-col justify-between">
        <div className="p-4 space-y-4">
          {/* Miro Brand Wordmark + Clickable Plan Badge */}
          <div className="px-1 pt-0.5 pb-1 flex items-center justify-between">
            <Link href="/dashboard">
              <MiroBrandLogo size="sm" showWordmark />
            </Link>
            <button
              type="button"
              onClick={() => openPricingWithReason(null)}
              title="Klik untuk melihat & upgrade Paket"
              className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-[5px] cursor-pointer transition ${
                activePlan === "free"
                  ? "bg-[#f2f2f3] hover:bg-[#e5e5e8] text-[#656b81]"
                  : activePlan === "starter"
                    ? "bg-[#e8ecff] hover:bg-[#dbe2ff] text-[#4262ff]"
                    : "bg-[#ffd02f] hover:bg-[#f6c619] text-[#050038]"
              }`}
            >
              {activePlan}
            </button>
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => setTeamMenuOpen((o) => !o)}
              className="w-full flex items-center justify-between p-2 rounded-[8px] border border-[#e6e6e6] bg-[#fbfbfb] hover:bg-[#f2f2f3] transition cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-7 h-7 rounded-[6px] bg-[#050038] text-white text-xs font-bold flex items-center justify-center shrink-0">
                  {activeTeam?.name?.[0]?.toUpperCase() || "M"}
                </div>
                <p className="text-[13px] font-semibold text-[#1c1c1e] truncate">
                  {activeTeam?.name || "Workspace"}
                </p>
              </div>
              <ChevronDown className="w-4 h-4 text-[#656b81] shrink-0" />
            </button>

            <AnimatePresence>
              {teamMenuOpen && (
                <motion.div
                  initial={{ opacity: 0, y: -6, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -4, scale: 0.97 }}
                  className="absolute left-0 right-0 top-12 z-30 rounded-[12px] miro-popover p-1.5 space-y-0.5"
                >
                  <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#656b81]">
                    Switch Team
                  </p>
                  {teams.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setActiveTeamId(t.id);
                        setNav({ type: "home" });
                        setTeamMenuOpen(false);
                      }}
                      className="w-full flex items-center justify-between px-2.5 py-2 rounded-[8px] text-xs font-semibold hover:bg-[#f2f2f3] text-[#1c1c1e] cursor-pointer"
                    >
                      <span className="truncate">{t.name}</span>
                      {t.id === activeTeam?.id && (
                        <Check className="w-3.5 h-3.5 text-[#4262ff]" />
                      )}
                    </button>
                  ))}
                  <div className="border-t border-[#ececec] pt-1 mt-1 space-y-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setTeamMenuOpen(false);
                        setShowTeamMembersModal(true);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-[8px] text-xs font-semibold text-[#1c1c1e] hover:bg-[#f2f2f3] cursor-pointer"
                    >
                      <Users className="w-3.5 h-3.5 text-[#4262ff]" />
                      Kelola Anggota Team
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTeamMenuOpen(false);
                        setShowNewTeamModal(true);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-[8px] text-xs font-semibold text-[#4262ff] hover:bg-[#e8ecff] cursor-pointer"
                    >
                      <Building2 className="w-3.5 h-3.5" />+ Buat Team Baru
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Global + Create New CTA */}
          <button
            type="button"
            disabled={Boolean(creatingKey)}
            onClick={() => void handleCreateBoard("blank")}
            className="w-full py-2.5 px-3.5 rounded-[8px] bg-[#4262ff] hover:bg-[#3353ef] disabled:opacity-60 text-white font-semibold text-[13px] flex items-center justify-center gap-2 transition cursor-pointer"
          >
            {creatingKey === "blank" ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Plus className="w-4 h-4" />
            )}
            Create new
          </button>

          {/* Main Navigation */}
          <nav className="space-y-0.5 text-[13px]">
            <button
              type="button"
              onClick={() => setNav({ type: "home" })}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-[8px] transition cursor-pointer ${
                nav.type === "home"
                  ? "bg-[#e8ecff] text-[#4262ff] font-semibold"
                  : "text-[#1c1c1e] hover:bg-[#f2f2f3] font-medium"
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Home className="w-4 h-4" />
                Home
              </span>
              <span className="text-xs opacity-65">
                {activeNonArchivedCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setNav({ type: "templates" })}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-[8px] transition cursor-pointer ${
                nav.type === "templates"
                  ? "bg-[#e8ecff] text-[#4262ff] font-semibold"
                  : "text-[#1c1c1e] hover:bg-[#f2f2f3] font-medium"
              }`}
            >
              <span className="flex items-center gap-2.5">
                <LayoutTemplate className="w-4 h-4" />
                Templates Market
              </span>
              <span className="text-xs opacity-65">
                {marketplaceTemplates.length + BOARD_TEMPLATES.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setNav({ type: "starred" })}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-[8px] transition cursor-pointer ${
                nav.type === "starred"
                  ? "bg-[#e8ecff] text-[#4262ff] font-semibold"
                  : "text-[#1c1c1e] hover:bg-[#f2f2f3] font-medium"
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Star className="w-4 h-4" />
                Starred
              </span>
              <span className="text-xs opacity-65">{starredIds.size}</span>
            </button>

            <button
              type="button"
              onClick={() => setNav({ type: "shared" })}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-[8px] transition cursor-pointer ${
                nav.type === "shared"
                  ? "bg-[#e8ecff] text-[#4262ff] font-semibold"
                  : "text-[#1c1c1e] hover:bg-[#f2f2f3] font-medium"
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Users className="w-4 h-4" />
                Shared with me
              </span>
              <span className="text-xs opacity-65">{guestBoards.length}</span>
            </button>

            <button
              type="button"
              onClick={() => setNav({ type: "trash" })}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-[8px] transition cursor-pointer ${
                nav.type === "trash"
                  ? "bg-[#e8ecff] text-[#4262ff] font-semibold"
                  : "text-[#1c1c1e] hover:bg-[#f2f2f3] font-medium"
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Trash2 className="w-4 h-4" />
                Trash
              </span>
              <span className="text-xs opacity-65">
                {activeTeamBoards.filter((b) => b.is_archived).length}
              </span>
            </button>
          </nav>

          {/* Spaces Hierarchy */}
          <div className="pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between px-2 mb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Spaces
              </span>
              <button
                type="button"
                onClick={() => setShowNewSpaceModal(true)}
                title="Buat Space Baru"
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-indigo-600 transition cursor-pointer"
              >
                <FolderPlus className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-0.5 max-h-48 overflow-y-auto">
              {teamSpaces.length === 0 ? (
                <p className="text-xs text-slate-400 px-2 py-1.5">
                  Belum ada Space proyek.
                </p>
              ) : (
                teamSpaces.map((sp) => {
                  const active =
                    nav.type === "space" && nav.spaceId === sp.id;
                  const count = activeTeamBoards.filter(
                    (b) => !b.is_archived && b.space_id === sp.id
                  ).length;
                  return (
                    <button
                      key={sp.id}
                      type="button"
                      onClick={() => setNav({ type: "space", spaceId: sp.id })}
                      className={`w-full flex items-center justify-between px-2.5 py-2 rounded-[8px] text-[13px] transition cursor-pointer ${
                        active
                          ? "bg-[#e8ecff] text-[#4262ff] font-semibold"
                          : "text-[#1c1c1e] hover:bg-[#f2f2f3] font-medium"
                      }`}
                    >
                      <span className="flex items-center gap-2 truncate">
                        <span>{sp.icon}</span>
                        <span className="truncate">{sp.name}</span>
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {count}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Bottom Subscription Plan Card + Profile */}
        <div className="p-4 border-t border-slate-200/80 space-y-3 bg-slate-50/60">
          {activeTeam && (
            <div className="p-3 rounded-xl bg-white border border-slate-200/90 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Crown className="w-3.5 h-3.5 text-amber-500" />
                  {activePlan === "free"
                    ? "Paket Free (3 Board)"
                    : activePlan === "starter"
                      ? "Paket Starter"
                      : "Paket Business"}
                </span>
                <span className="text-[11px] font-semibold text-slate-500">
                  {activePlan === "free"
                    ? `${Math.min(activeNonArchivedCount, 3)}/3`
                    : `${activeNonArchivedCount} • ∞`}
                </span>
              </div>
              {activePlan === "free" && (
                <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      activeNonArchivedCount > 3
                        ? "bg-amber-500"
                        : "bg-indigo-600"
                    }`}
                    style={{
                      width: `${Math.min(100, (activeNonArchivedCount / 3) * 100)}%`,
                    }}
                  />
                </div>
              )}
              <p className="text-[11px] text-slate-500 leading-snug">
                {activePlan === "free"
                  ? activeNonArchivedCount > 3
                    ? `${activeNonArchivedCount - 3} board lama otomatis View-Only.`
                    : "3 board terbaru tetap Editable."
                  : activePlan === "business"
                    ? "Unlimited Board + Gratis semua Template Berbayar."
                    : "Unlimited Editable Boards & fitur fasilitasi penuh."}
              </p>
              <button
                type="button"
                onClick={() => openPricingWithReason(null)}
                className="w-full py-1.5 px-2.5 rounded-[7px] text-[11px] font-semibold bg-[#4262ff] hover:bg-[#3353ef] text-white transition cursor-pointer"
              >
                {activePlan === "free"
                  ? "Upgrade Paket"
                  : "Kelola Paket Langganan"}
              </button>
            </div>
          )}

          <div className="flex items-center justify-between pt-1">
            <div className="flex items-center gap-2.5 min-w-0">
              {profile.avatar_url ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={profile.avatar_url}
                  alt={profile.full_name || "Profile"}
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
                />
              ) : (
                <div
                  className="w-8 h-8 rounded-full text-white text-xs font-bold flex items-center justify-center shrink-0"
                  style={{ backgroundColor: profile.avatar_color || "#6366f1" }}
                >
                  {(profile.full_name || profile.email || "U")[0].toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900 truncate">
                  {profile.full_name || "Creator"}
                </p>
                <p className="text-[11px] text-slate-500 truncate">
                  {profile.email}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              title="Keluar"
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0">
        {/* Top Search & Command Bar */}
        <header className="h-16 bg-white border-b border-slate-200/80 px-6 flex items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari board atau template di workspace ini..."
              className="w-full pl-10 pr-16 py-2 text-sm rounded-xl bg-slate-100/80 border border-transparent focus:bg-white focus:border-indigo-500 focus:outline-none transition"
            />
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[11px] font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              ⌘K
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => importTemplateInputRef.current?.click()}
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-[#4262ff]" />
              <span>Import Template (.json)</span>
            </button>

            <button
              type="button"
              onClick={() => setShowCreatorPayoutModal(true)}
              title="Saldo Penghasilan & Payout Penjualan Template"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100/80 text-xs font-bold text-emerald-800 transition cursor-pointer"
            >
              <Wallet className="w-3.5 h-3.5 text-emerald-700" />
              <span>Saldo Kreator</span>
            </button>

            <button
              type="button"
              onClick={() => setShowTeamMembersModal(true)}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition cursor-pointer"
            >
              <Users className="w-3.5 h-3.5 text-[#4262ff]" />
              <span>Members</span>
            </button>

            <button
              type="button"
              onClick={() => openPricingWithReason(null)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#ffd02f] hover:bg-[#f6c619] text-[#050038] text-xs font-bold transition cursor-pointer"
            >
              <Crown className="w-3.5 h-3.5" />
              <span>
                {activePlan === "free" ? "Upgrade Paket" : `Paket ${activePlan}`}
              </span>
            </button>

            <NotificationBell userId={profile.id} />

            <Link
              href={`/board/new?team=${activeTeam?.id ?? ""}`}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              memo.new
            </Link>
          </div>
        </header>

        <div className="flex-1 p-6 sm:p-8 space-y-8 overflow-y-auto">
          {/* Deep-Linked Shared Template Spotlight Banner */}
          {highlightedTemplate && (
            <div className="rounded-2xl bg-gradient-to-r from-[#eef2ff] to-white border border-[#c7d4ff] p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                {highlightedTemplate.thumbnail_url && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={highlightedTemplate.thumbnail_url}
                    alt={highlightedTemplate.title}
                    className="w-24 h-15 rounded-xl object-cover border border-black/10 shrink-0"
                  />
                )}
                <div>
                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#4262ff]">
                    Template Dibagikan untuk Anda
                  </span>
                  <h3 className="text-base font-bold text-[#050038]">
                    {highlightedTemplate.title}
                  </h3>
                  <p className="text-xs text-[#656b81]">
                    Oleh {highlightedTemplate.creator_name} •{" "}
                    {highlightedTemplate.is_paid
                      ? formatRupiah(highlightedTemplate.price_idr)
                      : "Gratis"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  void handleUseMarketplaceTemplate(highlightedTemplate)
                }
                className="px-4 py-2.5 rounded-xl bg-[#4262ff] hover:bg-[#3353ef] text-white text-xs font-bold cursor-pointer shrink-0"
              >
                {isMarketplaceTemplateUnlocked(highlightedTemplate)
                  ? "Pakai Template Sekarang →"
                  : `Beli & Pakai (${formatRupiah(highlightedTemplate.price_idr)})`}
              </button>
            </div>
          )}

          {/* DEDICATED TEMPLATES MARKETPLACE VIEW */}
          {nav.type === "templates" ? (
            <div className="space-y-6">
              <div className="rounded-2xl bg-white border border-[#e6e6e6] p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#eef2ff] text-[#4262ff] text-[11px] font-bold mb-1.5">
                    <Sparkles className="w-3 h-3" />
                    <span>Memoverse Template Marketplace</span>
                  </div>
                  <h1 className="font-miro-display text-2xl font-bold text-[#050038]">
                    Template Komunitas (Gratis & Berbayar)
                  </h1>
                  <p className="text-xs text-[#656b81] mt-1">
                    Pakai template siap pakai karya kreator lain, import file{" "}
                    <code>.memo-template.json</code>, atau export board Anda sendiri lengkap dengan thumbnail custom.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowCreatorPayoutModal(true)}
                    className="px-3.5 py-2 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-xs font-bold text-emerald-800 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Wallet className="w-3.5 h-3.5 text-emerald-700" />
                    <span>Creator Payout Dashboard</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => importTemplateInputRef.current?.click()}
                    className="px-3.5 py-2 rounded-xl border border-[#dce0ea] bg-white hover:bg-[#f5f6fa] text-xs font-semibold text-[#1c1c1e] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#4262ff]" />
                    <span>Import File (.json)</span>
                  </button>

                  {activeTeamBoards.filter((b) => !b.is_archived).length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        const firstBoard = activeTeamBoards.find(
                          (b) => !b.is_archived
                        );
                        if (firstBoard) {
                          setPublishModalTarget({ board: firstBoard });
                        }
                      }}
                      className="px-4 py-2 rounded-xl bg-[#4262ff] hover:bg-[#3353ef] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Globe className="w-3.5 h-3.5" />
                      <span>Export Board ke Marketplace</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Filter Tabs */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex rounded-xl bg-white border border-[#e6e6e6] p-1 text-xs">
                  {(
                    [
                      { id: "all", label: "Semua Template" },
                      { id: "free", label: "Gratis (Free)" },
                      { id: "paid", label: "Berbayar (Paid)" },
                      { id: "mine", label: "Template Saya" },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setTemplatePriceFilter(tab.id)}
                      className={`px-3.5 py-1.5 rounded-lg font-semibold transition cursor-pointer ${
                        templatePriceFilter === tab.id
                          ? "bg-[#e8ecff] text-[#4262ff]"
                          : "text-[#656b81] hover:text-[#1c1c1e]"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {activePlan !== "business" && (
                  <button
                    type="button"
                    onClick={() =>
                      openPricingWithReason(
                        "Upgrade ke Paket Business untuk membuka seluruh Template Berbayar secara gratis!"
                      )
                    }
                    className="text-xs font-semibold text-[#4262ff] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <Crown className="w-3.5 h-3.5 text-amber-500" />
                    <span>Buka semua template berbayar dengan Paket Business →</span>
                  </button>
                )}
              </div>

              {/* Community Published Templates Grid */}
              {filteredMarketplaceTemplates.length === 0 ? (
                <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-white/70 py-12 px-6 text-center space-y-2">
                  <LayoutTemplate className="w-8 h-8 text-slate-400 mx-auto" />
                  <p className="text-sm font-bold text-slate-700">
                    Belum ada template komunitas pada filter ini
                  </p>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Klik menu <strong>⋯ → Export / Jadikan Template</strong> pada salah satu board Anda (atau dari tombol Export di dalam Board) untuk mempublikasikan template pertama beserta thumbnail!
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {filteredMarketplaceTemplates.map((tpl) =>
                    renderMarketplaceTemplateCard(tpl)
                  )}
                </div>
              )}

              {/* Built-In Official Starter Templates */}
              <section className="pt-4 border-t border-[#e6e6e6]">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                  Template Resmi Memo (Gratis)
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
                  {BOARD_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.key}
                      type="button"
                      disabled={Boolean(creatingKey)}
                      onClick={() => void handleCreateBoard(tpl.key)}
                      className="group text-left rounded-2xl bg-white border border-slate-200/90 p-3.5 hover:border-indigo-400 hover:shadow-md transition cursor-pointer flex flex-col justify-between"
                    >
                      <div>
                        <div
                          className="h-16 rounded-xl flex items-center justify-center text-2xl mb-2.5 border border-black/5 relative"
                          style={{ backgroundColor: tpl.accent }}
                        >
                          {creatingKey === tpl.key ? (
                            <Loader2 className="w-5 h-5 animate-spin text-slate-800" />
                          ) : (
                            tpl.badge
                          )}
                          <span className="absolute top-1.5 right-1.5 px-1.5 py-0.2 rounded bg-emerald-600 text-white text-[9px] font-bold">
                            FREE
                          </span>
                        </div>
                        <p className="text-xs font-bold text-slate-900 group-hover:text-indigo-600 transition line-clamp-1">
                          {tpl.name}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">
                          {tpl.category}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            </div>
          ) : (
            <>
              {/* Contextual Space Overview Header OR Templates Strip on Home */}
              {currentSpace ? (
                <div className="rounded-2xl bg-white border border-slate-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-2xl">
                      {currentSpace.icon}
                    </div>
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                        Space Overview
                      </span>
                      <h1 className="text-2xl font-bold text-slate-900">
                        {currentSpace.name}
                      </h1>
                      <p className="text-sm text-slate-500 mt-0.5">
                        {currentSpace.description ||
                          "Ruang kolaborasi terfokus untuk mengelompokkan board proyek ini."}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCreateBoard("blank")}
                      className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      Board Baru di Space
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteSpace(currentSpace.id)}
                      title="Hapus Space (Board tetap aman)"
                      className="p-2 rounded-xl border border-slate-200 text-slate-500 hover:text-rose-600 hover:border-rose-200 transition cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ) : (
                nav.type === "home" && (
                  <section className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Mulai dari Template
                      </h2>
                      <button
                        type="button"
                        onClick={() => setNav({ type: "templates" })}
                        className="text-xs font-semibold text-[#4262ff] hover:underline cursor-pointer"
                      >
                        Jelajahi Template Marketplace ({marketplaceTemplates.length} Komunitas) →
                      </button>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
                      {BOARD_TEMPLATES.map((tpl) => (
                        <button
                          key={tpl.key}
                          type="button"
                          disabled={Boolean(creatingKey)}
                          onClick={() => void handleCreateBoard(tpl.key)}
                          className="group text-left rounded-2xl bg-white border border-slate-200/90 p-3.5 hover:border-indigo-400 hover:shadow-md transition cursor-pointer flex flex-col justify-between"
                        >
                          <div>
                            <div
                              className="h-16 rounded-xl flex items-center justify-center text-2xl mb-2.5 border border-black/5"
                              style={{ backgroundColor: tpl.accent }}
                            >
                              {creatingKey === tpl.key ? (
                                <Loader2 className="w-5 h-5 animate-spin text-slate-800" />
                              ) : (
                                tpl.badge
                              )}
                            </div>
                            <p className="text-xs font-bold text-slate-900 group-hover:text-indigo-600 transition line-clamp-1">
                              {tpl.name}
                            </p>
                            <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">
                              {tpl.category}
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>

                    {/* Community Templates Spotlight Row on Home if any exist */}
                    {marketplaceTemplates.length > 0 && (
                      <div className="pt-2">
                        <div className="flex items-center justify-between mb-2.5">
                          <span className="text-xs font-bold text-[#050038] flex items-center gap-1.5">
                            <Sparkles className="w-3.5 h-3.5 text-[#4262ff]" />
                            Template Komunitas Terbaru (Free & Paid)
                          </span>
                          <button
                            type="button"
                            onClick={() => setNav({ type: "templates" })}
                            className="text-xs text-[#4262ff] font-semibold hover:underline cursor-pointer"
                          >
                            Lihat Semua
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                          {marketplaceTemplates
                            .slice(0, 4)
                            .map((tpl) => renderMarketplaceTemplateCard(tpl))}
                        </div>
                      </div>
                    )}
                  </section>
                )
              )}

              {/* Boards Grid */}
              <section>
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-miro-display text-xl font-bold text-[#050038]">
                    {nav.type === "home" && "Boards in this team"}
                    {nav.type === "starred" && "Starred boards"}
                    {nav.type === "shared" && "Shared with me"}
                    {nav.type === "trash" && "Trash"}
                    {nav.type === "space" &&
                      `Boards in ${currentSpace?.name ?? "Space"}`}
                  </h2>
                  <button
                    type="button"
                    onClick={() => void handleCreateBoard("blank")}
                    className="px-3.5 py-2 rounded-[8px] bg-[#4262ff] hover:bg-[#3353ef] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Create new
                  </button>
                </div>

                {filteredBoards.length === 0 ? (
                  <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-white/60 py-16 px-6 text-center">
                    <Layers className="w-8 h-8 text-slate-400 mx-auto mb-3" />
                    <p className="font-semibold text-sm text-slate-700">
                      Belum ada board di tampilan ini
                    </p>
                    <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                      {nav.type === "trash"
                        ? "Board yang dipindahkan ke Trash akan muncul di sini."
                        : "Buat board kosong baru atau pilih salah satu template di atas untuk memulai kolaborasi."}
                    </p>
                    {nav.type !== "trash" && nav.type !== "shared" && (
                      <button
                        type="button"
                        onClick={() => void handleCreateBoard("blank")}
                        className="mt-4 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        Buat Board Pertama
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {filteredBoards.map((board) => {
                      const isGuestBoard = board.team_id !== activeTeam?.id;
                      const isQuotaLocked =
                        !isGuestBoard &&
                        !board.is_archived &&
                        !editablePoolIds.has(board.id);
                      const isStarred = starredIds.has(board.id);
                      const boardSpace = spaces.find(
                        (s) => s.id === board.space_id
                      );

                      return (
                        <div
                          key={board.id}
                          className="group relative rounded-[12px] bg-white border border-[#e6e6e6] hover:border-[#4262ff] hover:shadow-md transition flex flex-col justify-between"
                        >
                          {/* Board Thumbnail Preview */}
                          <Link
                            href={`/board/${board.id}`}
                            className="block p-3 pb-0"
                          >
                            <div
                              className="h-32 rounded-xl relative overflow-hidden border border-black/5 flex items-center justify-center"
                              style={{
                                backgroundColor:
                                  board.thumbnail_accent || "#fef08a",
                                backgroundImage:
                                  "radial-gradient(rgba(15,23,42,0.12) 1px, transparent 1px)",
                                backgroundSize: "14px 14px",
                              }}
                            >
                              <div className="flex items-center gap-2 opacity-90 group-hover:scale-105 transition">
                                <div className="w-10 h-10 rounded-lg bg-white/90 shadow-xs border border-black/5" />
                                <div className="w-12 h-8 rounded-lg bg-slate-900/10 border border-slate-900/15" />
                              </div>

                              {/* Status Badges */}
                              <div className="absolute left-2.5 top-2.5 flex items-center gap-1.5">
                                {isQuotaLocked ? (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      openPricingWithReason(
                                        "Board ini berstatus View-Only karena batas Paket Free (3 board aktif). Upgrade ke Starter atau Business untuk membuka edit tanpa batas!"
                                      );
                                    }}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-950/85 hover:bg-amber-900 text-amber-200 text-[10px] font-semibold cursor-pointer"
                                  >
                                    <Lock className="w-2.5 h-2.5" />
                                    View-Only • Upgrade
                                  </button>
                                ) : board.is_archived ? (
                                  <span className="px-2 py-0.5 rounded-full bg-rose-900/85 text-white text-[10px] font-semibold">
                                    Archived
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded-full bg-white/85 text-slate-800 text-[10px] font-semibold backdrop-blur-xs">
                                    Editable
                                  </span>
                                )}

                                {board.public_access !== "none" && (
                                  <span
                                    title={`Public link: ${board.public_access}`}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-900/80 text-emerald-100 text-[10px] font-semibold"
                                  >
                                    <Globe className="w-2.5 h-2.5" />
                                    Public
                                  </span>
                                )}
                              </div>

                              {/* Star Button */}
                              <button
                                type="button"
                                onClick={(e) =>
                                  void handleToggleStar(board.id, e)
                                }
                                className={`absolute right-2.5 top-2.5 p-1.5 rounded-lg backdrop-blur-xs transition cursor-pointer ${
                                  isStarred
                                    ? "bg-amber-400 text-slate-950"
                                    : "bg-white/80 text-slate-500 opacity-0 group-hover:opacity-100 hover:text-amber-600"
                                }`}
                              >
                                <Star
                                  className={`w-3.5 h-3.5 ${
                                    isStarred ? "fill-current" : ""
                                  }`}
                                />
                              </button>
                            </div>
                          </Link>

                          {/* Card Footer */}
                          <div className="p-3.5 flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              {renamingBoardId === board.id ? (
                                <input
                                  type="text"
                                  autoFocus
                                  value={renameText}
                                  onChange={(e) =>
                                    setRenameText(e.target.value)
                                  }
                                  onBlur={() =>
                                    void handleRenameBoard(board.id)
                                  }
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter")
                                      void handleRenameBoard(board.id);
                                    if (e.key === "Escape")
                                      setRenamingBoardId(null);
                                  }}
                                  className="w-full px-2 py-0.5 text-sm font-bold rounded border border-indigo-400 focus:outline-none"
                                />
                              ) : (
                                <Link
                                  href={`/board/${board.id}`}
                                  className="block font-bold text-sm text-slate-900 truncate hover:text-indigo-600"
                                >
                                  {board.title}
                                </Link>
                              )}

                              <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-500">
                                {boardSpace && (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded bg-slate-100 text-slate-700 font-medium truncate max-w-[120px]">
                                    {boardSpace.icon} {boardSpace.name}
                                  </span>
                                )}
                                <span>
                                  {new Date(
                                    board.updated_at
                                  ).toLocaleDateString("id-ID", {
                                    day: "numeric",
                                    month: "short",
                                  })}
                                </span>
                              </div>
                            </div>

                            {/* Context Menu Trigger */}
                            <div className="relative">
                              <button
                                type="button"
                                onClick={() =>
                                  setOpenMenuBoardId((cur) =>
                                    cur === board.id ? null : board.id
                                  )
                                }
                                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                              >
                                <MoreHorizontal className="w-4 h-4" />
                              </button>

                              <AnimatePresence>
                                {openMenuBoardId === board.id && (
                                  <motion.div
                                    initial={{ opacity: 0, scale: 0.95, y: 4 }}
                                    animate={{ opacity: 1, scale: 1, y: 0 }}
                                    exit={{ opacity: 0, scale: 0.96 }}
                                    transition={{
                                      type: "spring",
                                      stiffness: 480,
                                      damping: 30,
                                    }}
                                    className="absolute right-0 bottom-9 z-30 w-56 rounded-2xl bg-white border border-slate-200 shadow-xl p-1.5 text-xs space-y-0.5"
                                  >
                                    {!board.is_archived ? (
                                      <>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setOpenMenuBoardId(null);
                                            setPublishModalTarget({ board });
                                          }}
                                          className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl hover:bg-[#eef2ff] text-[#4262ff] font-semibold cursor-pointer"
                                        >
                                          <Download className="w-3.5 h-3.5" />
                                          Export / Jadikan Template...
                                        </button>

                                        <button
                                          type="button"
                                          onClick={() => {
                                            setOpenMenuBoardId(null);
                                            setRenamingBoardId(board.id);
                                            setRenameText(board.title);
                                          }}
                                          className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl hover:bg-slate-50 text-slate-700 font-medium cursor-pointer"
                                        >
                                          <Pencil className="w-3.5 h-3.5" />
                                          Ganti Nama
                                        </button>

                                        <button
                                          type="button"
                                          onClick={() =>
                                            void handleDuplicateBoard(board)
                                          }
                                          className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl hover:bg-slate-50 text-slate-700 font-medium cursor-pointer"
                                        >
                                          <Copy className="w-3.5 h-3.5" />
                                          Duplikasi Board
                                        </button>

                                        <button
                                          type="button"
                                          onClick={() => {
                                            void copyTextSafe(
                                              `${window.location.origin}/board/${board.id}`
                                            );
                                            setOpenMenuBoardId(null);
                                            showToast("Link board disalin ✓");
                                          }}
                                          className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl hover:bg-slate-50 text-slate-700 font-medium cursor-pointer"
                                        >
                                          <Share2 className="w-3.5 h-3.5" />
                                          Salin Link Board
                                        </button>

                                        {teamSpaces.length > 0 &&
                                          !isGuestBoard && (
                                            <div className="border-t border-slate-100 pt-1 mt-1">
                                              <p className="px-2.5 py-1 text-[10px] font-bold uppercase text-slate-400">
                                                Pindah ke Space
                                              </p>
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  void handleAssignSpace(
                                                    board.id,
                                                    null
                                                  )
                                                }
                                                className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-slate-50 text-slate-600 cursor-pointer"
                                              >
                                                — Tanpa Space
                                              </button>
                                              {teamSpaces.map((sp) => (
                                                <button
                                                  key={sp.id}
                                                  type="button"
                                                  onClick={() =>
                                                    void handleAssignSpace(
                                                      board.id,
                                                      sp.id
                                                    )
                                                  }
                                                  className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-slate-50 text-slate-700 truncate cursor-pointer"
                                                >
                                                  {sp.icon} {sp.name}
                                                </button>
                                              ))}
                                            </div>
                                          )}

                                        {!isGuestBoard && (
                                          <div className="border-t border-slate-100 pt-1 mt-1">
                                            <button
                                              type="button"
                                              onClick={() =>
                                                void handleArchiveToggle(
                                                  board,
                                                  true
                                                )
                                              }
                                              className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl hover:bg-rose-50 text-rose-600 font-medium cursor-pointer"
                                            >
                                              <Trash2 className="w-3.5 h-3.5" />
                                              Pindahkan ke Trash
                                            </button>
                                          </div>
                                        )}
                                      </>
                                    ) : (
                                      <>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            void handleArchiveToggle(
                                              board,
                                              false
                                            )
                                          }
                                          className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl hover:bg-emerald-50 text-emerald-700 font-medium cursor-pointer"
                                        >
                                          <ArchiveRestore className="w-3.5 h-3.5" />
                                          Pulihkan Board
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            void handlePermanentDelete(board.id)
                                          }
                                          className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl hover:bg-rose-50 text-rose-600 font-medium cursor-pointer"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                          Hapus Permanen
                                        </button>
                                      </>
                                    )}
                                  </motion.div>
                                )}
                              </AnimatePresence>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      </main>

      {/* Pricing & Plans Upgrade Modal */}
      <AnimatePresence>
        {showPricingModal && activeTeam && (
          <PricingPlansModal
            teamId={activeTeam.id}
            teamName={activeTeam.name}
            currentPlan={activePlan}
            userId={profile.id}
            highlightReason={pricingHighlightReason}
            onPlanUpdated={(nextPlan) => {
              setTeams((prev) =>
                prev.map((t) =>
                  t.id === activeTeam.id ? { ...t, plan: nextPlan } : t
                )
              );
              showToast(`Paket berhasil diperbarui ke ${nextPlan.toUpperCase()}!`);
            }}
            onClose={() => setShowPricingModal(false)}
          />
        )}
      </AnimatePresence>

      {/* Export & Publish Template Modal (Custom Thumbnail + Free/Paid) */}
      <AnimatePresence>
        {publishModalTarget && (
          <PublishTemplateModal
            board={publishModalTarget.board}
            userId={profile.id}
            creatorName={profile.full_name || profile.email || "Creator"}
            teamPlan={activePlan}
            existingTemplate={publishModalTarget.existingTemplate}
            onPublished={(saved) => {
              setMarketplaceTemplates((prev) => {
                const exists = prev.some((t) => t.id === saved.id);
                return exists
                  ? prev.map((t) => (t.id === saved.id ? saved : t))
                  : [saved, ...prev];
              });
              showToast(`Template "${saved.title}" dipublikasikan!`);
            }}
            onClose={() => setPublishModalTarget(null)}
          />
        )}
      </AnimatePresence>

      {/* Buy Paid Template Modal */}
      <AnimatePresence>
        {buyModalTemplate && (
          <BuyTemplateModal
            template={buyModalTemplate}
            userId={profile.id}
            onPurchasedAndUse={(purchasedTpl) => {
              setPurchasedIds((prev) => new Set([...prev, purchasedTpl.id]));
              setBuyModalTemplate(null);
              showToast(`Pembelian "${purchasedTpl.title}" berhasil!`);
              setTimeout(() => {
                void handleUseMarketplaceTemplate(purchasedTpl);
              }, 60);
            }}
            onOpenUpgradeBusiness={() => {
              setBuyModalTemplate(null);
              openPricingWithReason(
                "Aktifkan Paket Business untuk membuka seluruh Template Berbayar tanpa perlu membeli satu per satu!"
              );
            }}
            onClose={() => setBuyModalTemplate(null)}
          />
        )}
      </AnimatePresence>

      {/* Command Palette Modal (Cmd+K / Ctrl+K) */}
      <AnimatePresence>
        {cmdOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setCmdOpen(false)}
            className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-xs flex items-start justify-center pt-24 p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: -10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: -8 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
            >
              <div className="p-3.5 border-b border-slate-100 flex items-center gap-2.5">
                <Command className="w-4 h-4 text-indigo-600" />
                <input
                  type="text"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Ketik nama board, space, atau template..."
                  className="flex-1 text-sm focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setCmdOpen(false)}
                  className="p-1 rounded-lg hover:bg-slate-100 text-slate-400"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="max-h-80 overflow-y-auto p-2 space-y-1">
                <p className="px-2.5 py-1 text-[10px] font-bold uppercase text-slate-400">
                  Quick Actions
                </p>
                {BOARD_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.key}
                    type="button"
                    onClick={() => {
                      setCmdOpen(false);
                      void handleCreateBoard(tpl.key);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-indigo-50 text-left text-xs font-semibold text-slate-800 cursor-pointer"
                  >
                    <span>{tpl.badge}</span>
                    <span>Buat Board: {tpl.name}</span>
                  </button>
                ))}

                <p className="px-2.5 pt-2 py-1 text-[10px] font-bold uppercase text-slate-400">
                  Jump to Board
                </p>
                {activeTeamBoards
                  .filter(
                    (b) =>
                      !b.is_archived &&
                      b.title.toLowerCase().includes(searchQuery.toLowerCase())
                  )
                  .slice(0, 8)
                  .map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => {
                        setCmdOpen(false);
                        router.push(`/board/${b.id}`);
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-slate-100 text-left text-xs font-medium text-slate-700 cursor-pointer"
                    >
                      <span className="truncate">{b.title}</span>
                      <span className="text-[10px] text-slate-400">Open →</span>
                    </button>
                  ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Create Space Modal */}
      <AnimatePresence>
        {showNewSpaceModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl p-6"
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-lg">Buat Space Proyek Baru</h3>
                <button
                  type="button"
                  onClick={() => setShowNewSpaceModal(false)}
                  className="p-1 rounded-lg hover:bg-slate-100 text-slate-400"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form
                onSubmit={(e) => void handleCreateSpace(e)}
                className="space-y-4"
              >
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Pilih Ikon
                  </label>
                  <div className="flex gap-1.5 flex-wrap">
                    {SPACE_ICONS.map((ic) => (
                      <button
                        key={ic}
                        type="button"
                        onClick={() => setNewSpaceIcon(ic)}
                        className={`w-9 h-9 rounded-xl text-lg flex items-center justify-center border transition cursor-pointer ${
                          newSpaceIcon === ic
                            ? "border-indigo-600 bg-indigo-50"
                            : "border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        {ic}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nama Space
                  </label>
                  <input
                    type="text"
                    required
                    value={newSpaceName}
                    onChange={(e) => setNewSpaceName(e.target.value)}
                    placeholder="Misal: Q1 Mobile App Redesign"
                    className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Deskripsi Konteks (Opsional)
                  </label>
                  <textarea
                    rows={2}
                    value={newSpaceDesc}
                    onChange={(e) => setNewSpaceDesc(e.target.value)}
                    placeholder="Tujuan proyek, anggota, dan ringkasan artefak..."
                    className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowNewSpaceModal(false)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
                  >
                    Simpan Space
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Create Team Modal */}
      <AnimatePresence>
        {showTeamMembersModal && activeTeam && (
          <TeamMembersModal
            team={activeTeam}
            currentUserId={profile.id}
            currentUserName={profile.full_name || profile.email || "Admin"}
            onClose={() => setShowTeamMembersModal(false)}
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {showNewTeamModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl p-6"
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-lg">Buat Team Workspace Baru</h3>
                <button
                  type="button"
                  onClick={() => setShowNewTeamModal(false)}
                  className="p-1 rounded-lg hover:bg-slate-100 text-slate-400"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form
                onSubmit={(e) => void handleCreateTeam(e)}
                className="space-y-4"
              >
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nama Team / Organisasi
                  </label>
                  <input
                    type="text"
                    required
                    value={newTeamName}
                    onChange={(e) => setNewTeamName(e.target.value)}
                    placeholder="Misal: Koda Engineering"
                    className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowNewTeamModal(false)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
                  >
                    Buat Team
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Creator Payout & Earnings Dashboard Modal */}
      <AnimatePresence>
        {showCreatorPayoutModal && (
          <CreatorPayoutModal
            userId={profile.id}
            creatorName={profile.full_name || profile.email || "Creator"}
            myTemplates={marketplaceTemplates.filter(
              (t) => t.creator_id === profile.id
            )}
            onClose={() => setShowCreatorPayoutModal(false)}
          />
        )}
      </AnimatePresence>

      {/* First-Time Onboarding Profiler Wizard */}
      <AnimatePresence>
        {showOnboarding && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              className="w-full max-w-lg rounded-3xl bg-white border border-slate-200 shadow-2xl p-7"
            >
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-semibold mb-3">
                <Sparkles className="w-3.5 h-3.5" />
                Selamat datang di Memo!
              </div>
              <h3 className="text-2xl font-bold text-slate-900">
                Sesuaikan pengalaman workspace Anda
              </h3>
              <p className="text-sm text-slate-500 mt-1">
                Workspace, Space pertama, dan <em>My First Board</em> Anda sudah
                siap digunakan.
              </p>

              <form
                onSubmit={(e) => void handleCompleteOnboarding(e)}
                className="mt-5 space-y-4"
              >
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                    Peran Utama Anda
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      "Product & PM",
                      "Engineering & System",
                      "UX / Product Design",
                      "Agile & Workshop",
                    ].map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setOnboardRole(r)}
                        className={`px-3 py-2.5 rounded-xl border text-xs font-semibold text-left transition cursor-pointer ${
                          onboardRole === r
                            ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                            : "border-slate-200 hover:bg-slate-50 text-slate-700"
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                    Fokus Kolaborasi Utama
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      "System Architecture & Flows",
                      "Brainstorming & Ideation",
                      "Kanban & Sprint Planning",
                      "Client Presentations",
                    ].map((u) => (
                      <button
                        key={u}
                        type="button"
                        onClick={() => setOnboardUseCase(u)}
                        className={`px-3 py-2.5 rounded-xl border text-xs font-semibold text-left transition cursor-pointer ${
                          onboardUseCase === u
                            ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                            : "border-slate-200 hover:bg-slate-50 text-slate-700"
                        }`}
                      >
                        {u}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-2 flex items-center justify-end gap-2">
                  <button
                    type="submit"
                    className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm transition cursor-pointer"
                  >
                    Masuk ke Workspace Memo →
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
