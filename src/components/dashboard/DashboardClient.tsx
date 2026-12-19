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
  parsePortableTemplateJson,
} from "@/lib/plans-and-templates";
import MiroBrandLogo from "@/components/brand/MiroBrandLogo";
import PublishTemplateModal from "@/components/templates/PublishTemplateModal";
import NotificationBell from "@/components/notifications/NotificationBell";
import TeamMembersModal from "@/components/dashboard/TeamMembersModal";
import McpAgentsModal, { AntigravityMark } from "@/components/mcp/McpAgentsModal";
import WorkspaceBackupAndPwa from "@/components/dashboard/WorkspaceBackupAndPwa";
import ThumbnailCropModal from "@/components/dashboard/ThumbnailCropModal";
import ProfileSettingsModal from "@/components/dashboard/ProfileSettingsModal";
import { loadUserPreferences } from "@/lib/user-preferences";
import type {
  Board,
  CanvasWidget,
  DashboardInboxItem,
  MarketplaceTemplate,
  Profile,
  Space,
  Team,
} from "@/types/memo";
import {
  ArchiveRestore,
  ArrowUpDown,
  AtSign,
  Building2,
  Check,
  CheckSquare,
  ChevronDown,
  Command,
  Copy,
  Download,
  ExternalLink,
  FolderPlus,
  Globe,
  Home,
  ImagePlus,
  Inbox,
  LayoutGrid,
  LayoutTemplate,
  List,
  Loader2,
  LogOut,
  Menu,
  MessageSquare,
  MoreHorizontal,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Settings,
  Share2,
  Star,
  Trash2,
  Upload,
  Users,
  X,
} from "lucide-react";

interface DashboardClientProps {
  initialProfile: Profile;
  initialTeams: Team[];
  initialSpaces: Space[];
  initialBoards: Board[];
  initialGuestBoards: Board[];
  initialStarredIds: string[];
  initialInboxItems?: DashboardInboxItem[];
  initialMarketplaceTemplates: MarketplaceTemplate[];
  initialPurchasedTemplateIds?: string[];
  highlightedTemplateId?: string | null;
}

type NavFilter =
  | { type: "home" }
  | { type: "inbox" }
  | { type: "templates" }
  | { type: "starred" }
  | { type: "shared" }
  | { type: "trash" }
  | { type: "space"; spaceId: string };

const SPACE_ICONS = ["#", "□", "◇", "○", "△", "⊞", "◈", "⌘"];

function StarterTemplateSchematic({ templateKey }: { templateKey: string }) {
  if (templateKey === "kanban") {
    return (
      <div className="w-full h-full p-2.5 grid grid-cols-3 gap-1.5">
        {[2, 1, 2].map((rows, colIdx) => (
          <div
            key={colIdx}
            className="rounded-[4px] border border-[#e5e5e2] bg-white p-1 space-y-1"
          >
            <div className="h-1 w-6 rounded-xs bg-[#d4d4d0]" />
            {Array.from({ length: rows }).map((_, rIdx) => (
              <div
                key={rIdx}
                className="h-2.5 rounded-[2px] bg-[#f5f5f3] border border-[#e8e8e5]"
              />
            ))}
          </div>
        ))}
      </div>
    );
  }

  if (templateKey === "flowchart") {
    return (
      <svg viewBox="0 0 140 60" className="w-full h-full" fill="none">
        <rect
          x="12"
          y="20"
          width="28"
          height="18"
          rx="9"
          fill="#ffffff"
          stroke="#1c1c1e"
          strokeWidth="1.2"
        />
        <polygon
          points="70,13 85,29 70,45 55,29"
          fill="#eef2ff"
          stroke="#4262ff"
          strokeWidth="1.2"
        />
        <rect
          x="98"
          y="10"
          width="30"
          height="15"
          rx="3"
          fill="#ffffff"
          stroke="#1c1c1e"
          strokeWidth="1.2"
        />
        <rect
          x="98"
          y="33"
          width="30"
          height="15"
          rx="3"
          fill="#ffffff"
          stroke="#1c1c1e"
          strokeWidth="1.2"
        />
        <path
          d="M40 29H55M85 29H92V17.5H98M85 29H92V40.5H98"
          stroke="#8e8e93"
          strokeWidth="1.15"
        />
      </svg>
    );
  }

  if (templateKey === "brainstorm" || templateKey === "retro") {
    return (
      <div className="w-full h-full p-2.5 grid grid-cols-3 gap-1.5 items-center">
        <div className="h-8 rounded-[3px] bg-[#fff6b3] border border-[#e8dc84]" />
        <div className="h-8 rounded-[3px] bg-[#dcfce7] border border-[#b8ebc9]" />
        <div className="h-8 rounded-[3px] bg-[#e8ecff] border border-[#c7d2fe]" />
      </div>
    );
  }

  return (
    <div className="w-full h-full flex items-center justify-center text-[#8e8e93]">
      <Plus className="w-4 h-4" strokeWidth={1.6} />
    </div>
  );
}

export default function DashboardClient({
  initialProfile,
  initialTeams,
  initialSpaces,
  initialBoards,
  initialGuestBoards,
  initialStarredIds,
  initialInboxItems = [],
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
  const [guestBoards, setGuestBoards] = useState<Board[]>(initialGuestBoards);
  const [starredIds, setStarredIds] = useState<Set<string>>(
    () => new Set(initialStarredIds)
  );

  const [marketplaceTemplates, setMarketplaceTemplates] = useState<
    MarketplaceTemplate[]
  >(initialMarketplaceTemplates);
  const [purchasedIds] = useState<Set<string>>(
    () => new Set(initialPurchasedTemplateIds ?? [])
  );
  const [templateFilter, setTemplateFilter] = useState<"all" | "mine">("all");

  const [nav, setNav] = useState<NavFilter>(() =>
    highlightedTemplateId ? { type: "templates" } : { type: "home" }
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [teamMenuOpen, setTeamMenuOpen] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [creatingKey, setCreatingKey] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [publishModalTarget, setPublishModalTarget] = useState<{
    board: Board;
    existingTemplate?: MarketplaceTemplate | null;
  } | null>(null);

  const [showOnboarding, setShowOnboarding] = useState(
    !initialProfile.onboarding_completed
  );
  const [onboardRole, setOnboardRole] = useState("Product Management");
  const [onboardUseCase, setOnboardUseCase] = useState(
    "System Architecture & Flows"
  );

  const [showNewSpaceModal, setShowNewSpaceModal] = useState(false);
  const [newSpaceName, setNewSpaceName] = useState("");
  const [newSpaceDesc, setNewSpaceDesc] = useState("");
  const [newSpaceIcon, setNewSpaceIcon] = useState("#");

  const [showNewTeamModal, setShowNewTeamModal] = useState(false);
  const [showProfileSettingsModal, setShowProfileSettingsModal] = useState(false);
  const [inboxFilter, setInboxFilter] = useState<"all" | "mentions" | "tasks" | "comments">("all");
  const [sortBy, setSortBy] = useState<"updated" | "opened" | "alpha">("updated");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [bulkMode, setBulkMode] = useState(false);
  const [selectedBoardIds, setSelectedBoardIds] = useState<Set<string>>(
    () => new Set()
  );
  const [bulkWorking, setBulkWorking] = useState(false);
  const [newTeamName, setNewTeamName] = useState("");
  const [showTeamMembersModal, setShowTeamMembersModal] = useState(false);
  const [showMcpModal, setShowMcpModal] = useState(false);

  const [openMenuBoardId, setOpenMenuBoardId] = useState<string | null>(null);
  const [renamingBoardId, setRenamingBoardId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState("");
  const [uploadingThumbnailBoardId, setUploadingThumbnailBoardId] = useState<
    string | null
  >(null);
  const [cropDraft, setCropDraft] = useState<{
    boardId: string;
    boardTitle: string;
    file: File;
  } | null>(null);
  const [previewRevision, setPreviewRevision] = useState<number>(1);
  const thumbnailTargetBoardIdRef = useRef<string | null>(null);
  const thumbnailFileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    function bumpPreviewRevision() {
      setPreviewRevision((v) => v + 1);
    }
    window.addEventListener("focus", bumpPreviewRevision);
    window.addEventListener("pageshow", bumpPreviewRevision);
    return () => {
      window.removeEventListener("focus", bumpPreviewRevision);
      window.removeEventListener("pageshow", bumpPreviewRevision);
    };
  }, []);

  function triggerBoardThumbnailPicker(boardId: string, e?: React.MouseEvent) {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    setOpenMenuBoardId(null);
    thumbnailTargetBoardIdRef.current = boardId;
    if (thumbnailFileInputRef.current) {
      thumbnailFileInputRef.current.value = "";
      thumbnailFileInputRef.current.click();
    }
  }

  function handleSelectThumbnailFile(boardId: string, file: File) {
    if (!file.type.startsWith("image/")) {
      showToast("Please select a valid image file (PNG, JPG, WebP).");
      return;
    }
    const targetBoard =
      boards.find((b) => b.id === boardId) ??
      guestBoards.find((b) => b.id === boardId);
    setCropDraft({
      boardId,
      boardTitle: targetBoard?.title || "Board",
      file,
    });
  }

  async function handleSaveCroppedBoardThumbnail(
    boardId: string,
    cropped: { blob: Blob; dataUrl: string }
  ) {
    setUploadingThumbnailBoardId(boardId);
    try {
      const { blob, dataUrl } = cropped;
      let finalUrl = dataUrl;
      const ext = blob.type === "image/webp" ? "webp" : "jpg";
      const storagePath = `thumbnails/${boardId}-${generateUuid().slice(0, 8)}.${ext}`;

      const { error: uploadErr } = await supabase.storage
        .from("board-assets")
        .upload(storagePath, blob, {
          contentType: blob.type || "image/webp",
          upsert: true,
        });

      if (!uploadErr) {
        const { data: pubData } = supabase.storage
          .from("board-assets")
          .getPublicUrl(storagePath);
        if (pubData?.publicUrl) {
          finalUrl = pubData.publicUrl;
        }
      }

      const { error: dbErr } = await supabase
        .from("boards")
        .update({ thumbnail_url: finalUrl })
        .eq("id", boardId);

      if (dbErr) throw dbErr;

      setBoards((prev) =>
        prev.map((b) =>
          b.id === boardId ? { ...b, thumbnail_url: finalUrl } : b
        )
      );
      setGuestBoards((prev) =>
        prev.map((b) =>
          b.id === boardId ? { ...b, thumbnail_url: finalUrl } : b
        )
      );
      setCropDraft(null);
      showToast("Custom board thumbnail saved ✓");
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : "Failed to upload board thumbnail."
      );
    } finally {
      setUploadingThumbnailBoardId(null);
    }
  }

  async function handleResetBoardThumbnail(boardId: string) {
    setOpenMenuBoardId(null);
    setUploadingThumbnailBoardId(boardId);
    try {
      const { error } = await supabase
        .from("boards")
        .update({ thumbnail_url: null })
        .eq("id", boardId);
      if (error) throw error;

      setBoards((prev) =>
        prev.map((b) => (b.id === boardId ? { ...b, thumbnail_url: null } : b))
      );
      setGuestBoards((prev) =>
        prev.map((b) => (b.id === boardId ? { ...b, thumbnail_url: null } : b))
      );
      setPreviewRevision((v) => v + 1);
      showToast("Switched back to live board preview ✓");
    } catch {
      showToast("Failed to reset thumbnail.");
    } finally {
      setUploadingThumbnailBoardId(null);
    }
  }

  function showToast(msg: string) {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((cur) => (cur === msg ? null : cur));
    }, 3000);
  }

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
      const ownBoards = activeTeamBoards.filter((b) => !b.is_archived);
      const seen = new Set(ownBoards.map((b) => b.id));
      const sharedBoards = guestBoards.filter((b) => !seen.has(b.id));
      list = [...ownBoards, ...sharedBoards].sort(
        (a, b) =>
          new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
      );
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (b) =>
          b.title.toLowerCase().includes(q) ||
          b.description.toLowerCase().includes(q)
      );
    }

    const sorted = [...list];
    if (sortBy === "alpha") {
      sorted.sort((a, b) => a.title.localeCompare(b.title));
    } else if (sortBy === "opened") {
      sorted.sort(
        (a, b) =>
          new Date(b.last_opened_at || b.updated_at).getTime() -
          new Date(a.last_opened_at || a.updated_at).getTime()
      );
    } else {
      sorted.sort(
        (a, b) =>
          new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
      );
    }
    return sorted;
  }, [nav, activeTeamBoards, guestBoards, starredIds, searchQuery, sortBy]);

  function toggleBoardSelection(boardId: string) {
    setSelectedBoardIds((prev) => {
      const next = new Set(prev);
      if (next.has(boardId)) next.delete(boardId);
      else next.add(boardId);
      return next;
    });
  }

  function clearBulkSelection() {
    setSelectedBoardIds(new Set());
    setBulkMode(false);
  }

  async function handleBulkStar() {
    const ids = Array.from(selectedBoardIds);
    if (ids.length === 0 || bulkWorking) return;
    setBulkWorking(true);
    try {
      const unstarred = ids.filter((id) => !starredIds.has(id));
      if (unstarred.length > 0) {
        await supabase
          .from("board_stars")
          .upsert(
            unstarred.map((board_id) => ({ user_id: profile.id, board_id })),
            { onConflict: "user_id,board_id" }
          );
        setStarredIds((prev) => {
          const next = new Set(prev);
          unstarred.forEach((id) => next.add(id));
          return next;
        });
        showToast(`Starred ${unstarred.length} board${unstarred.length === 1 ? "" : "s"}`);
      } else {
        await supabase
          .from("board_stars")
          .delete()
          .eq("user_id", profile.id)
          .in("board_id", ids);
        setStarredIds((prev) => {
          const next = new Set(prev);
          ids.forEach((id) => next.delete(id));
          return next;
        });
        showToast(`Removed star from ${ids.length} board${ids.length === 1 ? "" : "s"}`);
      }
      clearBulkSelection();
    } finally {
      setBulkWorking(false);
    }
  }

  async function handleBulkMoveToSpace(spaceId: string | null) {
    const ownIds = Array.from(selectedBoardIds).filter((id) =>
      activeTeamBoards.some((b) => b.id === id)
    );
    if (ownIds.length === 0 || bulkWorking) {
      showToast("Only boards in your workspace can be moved to a Space.");
      return;
    }
    setBulkWorking(true);
    try {
      const { error } = await supabase
        .from("boards")
        .update({ space_id: spaceId })
        .in("id", ownIds);
      if (!error) {
        setBoards((prev) =>
          prev.map((b) => (ownIds.includes(b.id) ? { ...b, space_id: spaceId } : b))
        );
        showToast(
          `Moved ${ownIds.length} board${ownIds.length === 1 ? "" : "s"}`
        );
        clearBulkSelection();
      }
    } finally {
      setBulkWorking(false);
    }
  }

  async function handleBulkArchiveToggle(archive: boolean) {
    const ownIds = Array.from(selectedBoardIds).filter((id) =>
      activeTeamBoards.some((b) => b.id === id)
    );
    if (ownIds.length === 0 || bulkWorking) {
      showToast("Only boards in your workspace can be archived or restored.");
      return;
    }
    setBulkWorking(true);
    try {
      const { error } = await supabase
        .from("boards")
        .update({ is_archived: archive })
        .in("id", ownIds);
      if (!error) {
        setBoards((prev) =>
          prev.map((b) =>
            ownIds.includes(b.id) ? { ...b, is_archived: archive } : b
          )
        );
        showToast(
          archive
            ? `Moved ${ownIds.length} board${ownIds.length === 1 ? "" : "s"} to Trash`
            : `Restored ${ownIds.length} board${ownIds.length === 1 ? "" : "s"}`
        );
        clearBulkSelection();
      }
    } finally {
      setBulkWorking(false);
    }
  }

  async function handleBulkPermanentDelete() {
    const ownIds = Array.from(selectedBoardIds).filter((id) =>
      activeTeamBoards.some((b) => b.id === id && b.is_archived)
    );
    if (ownIds.length === 0 || bulkWorking) return;
    setBulkWorking(true);
    try {
      const { error } = await supabase.from("boards").delete().in("id", ownIds);
      if (!error) {
        setBoards((prev) => prev.filter((b) => !ownIds.includes(b.id)));
        showToast(
          `Deleted ${ownIds.length} board${ownIds.length === 1 ? "" : "s"} permanently`
        );
        clearBulkSelection();
      }
    } finally {
      setBulkWorking(false);
    }
  }

  const filteredMarketplaceTemplates = useMemo(() => {
    let list = marketplaceTemplates;
    if (templateFilter === "mine") {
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
  }, [marketplaceTemplates, templateFilter, profile.id, searchQuery]);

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
      const title = tpl.key === "blank" ? "Untitled" : `${tpl.name}`;

      const userPrefs = loadUserPreferences();
      const defaultBgStyle =
        userPrefs.defaultGrid === "lines"
          ? "grid"
          : userPrefs.defaultGrid === "none"
            ? "blank"
            : "dots";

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
          background_style: defaultBgStyle,
          canvas_theme: userPrefs.defaultTheme,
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
          thumbnail_accent: tpl.thumbnail_accent || "#f4f4f1",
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

      if (!purchasedIds.has(tpl.id)) {
        await supabase.from("template_purchases").upsert(
          {
            template_id: tpl.id,
            buyer_id: profile.id,
            amount_idr: 0,
            payment_method: "FREE",
          },
          { onConflict: "template_id,buyer_id" }
        );
      }

      setBoards((prev) => [newBoard, ...prev]);
      router.push(`/board/${newBoard.id}`);
    } catch (err) {
      console.error("Failed creating board from template:", err);
      showToast("Failed to create board from template.");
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
          thumbnail_accent: pkg.thumbnailAccent || "#f4f4f1",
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
        await supabase.from("board_widgets").insert(othersOrRest(restInsert));
      }

      setBoards((prev) => [newBoard, ...prev]);
      router.push(`/board/${newBoard.id}`);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Invalid template JSON file."
      );
      setCreatingKey(null);
    }
  }

  function othersOrRest<T>(items: T[]): T[] {
    return items;
  }

  async function handleDeleteMarketplaceTemplate(templateId: string) {
    setMarketplaceTemplates((prev) => prev.filter((t) => t.id !== templateId));
    await supabase.from("marketplace_templates").delete().eq("id", templateId);
    showToast("Template deleted.");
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
          thumbnail_url: board.thumbnail_url,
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

  async function handleSignOut() {
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  function renderMarketplaceTemplateCard(tpl: MarketplaceTemplate) {
    const isMine = tpl.creator_id === profile.id;
    const isBusy = creatingKey === `mkt-${tpl.id}`;

    return (
      <div
        key={tpl.id}
        className="group rounded-[10px] bg-white border border-[#e4e4e0] hover:border-[#b8b8b2] transition flex flex-col justify-between overflow-hidden"
      >
        <div>
          <div
            onClick={() => void handleUseMarketplaceTemplate(tpl)}
            style={{ backgroundColor: tpl.thumbnail_accent || "#fafaf9" }}
            className="relative aspect-16/10 w-full border-b border-[#ecece9] overflow-hidden cursor-pointer flex items-center justify-center"
          >
            {tpl.thumbnail_url ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={tpl.thumbnail_url}
                alt={tpl.title}
                className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
              />
            ) : (
              <div className="flex flex-col items-center gap-1 text-[#6e6e73]">
                <LayoutTemplate className="w-5 h-5" strokeWidth={1.6} />
                <span className="text-[11px]">{tpl.category}</span>
              </div>
            )}

            <div className="absolute bottom-2 left-2 px-1.5 py-0.5 rounded-[4px] bg-white/90 text-[10.5px] font-medium text-[#555861] tabular-nums">
              {tpl.widget_count} items · {tpl.downloads_count} uses
            </div>
          </div>

          <div className="p-3 pb-2">
            <div className="flex items-center justify-between gap-2 text-[11px] text-[#6e6e73]">
              <span className="truncate">{tpl.category}</span>
              <span className="truncate">by {tpl.creator_name}</span>
            </div>
            <h3 className="text-[13.5px] font-semibold text-[#1c1c1e] mt-0.5 line-clamp-1">
              {tpl.title}
            </h3>
            {tpl.description && (
              <p className="text-[12px] text-[#656871] mt-0.5 line-clamp-2 leading-snug">
                {tpl.description}
              </p>
            )}
          </div>
        </div>

        <div className="px-3 pb-3 pt-1.5 flex items-center justify-between gap-1.5">
          <button
            type="button"
            disabled={Boolean(creatingKey)}
            onClick={() => void handleUseMarketplaceTemplate(tpl)}
            className="flex-1 h-8 px-3 rounded-[7px] text-xs font-medium inline-flex items-center justify-center transition cursor-pointer bg-[#4262ff] hover:bg-[#3353ef] text-white"
          >
            {isBusy ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <span>Use template</span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              const link = `${window.location.origin}/dashboard?template=${tpl.id}`;
              void copyTextSafe(link);
              showToast("Template link copied");
            }}
            title="Copy template link"
            className="w-8 h-8 rounded-[7px] border border-[#e4e4e0] hover:bg-[#f5f5f3] text-[#555861] flex items-center justify-center cursor-pointer"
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
                title="Edit template"
                className="w-8 h-8 rounded-[7px] border border-[#e4e4e0] hover:bg-[#f5f5f3] text-[#555861] flex items-center justify-center cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => void handleDeleteMarketplaceTemplate(tpl.id)}
                title="Delete template"
                className="w-8 h-8 rounded-[7px] border border-[#e4e4e0] hover:bg-rose-50 text-[#8e8e93] hover:text-rose-600 flex items-center justify-center cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-[#fbfaf8] text-[#1c1c1e]">
      <input
        ref={importTemplateInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(e) => void handleImportTemplateFile(e)}
      />

      <AnimatePresence>
        {toastMsg && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-3.5 py-2 rounded-[8px] bg-[#1c1c1e] text-white text-xs font-medium shadow-lg"
          >
            {toastMsg}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Sidebar Backdrop */}
      {mobileSidebarOpen && (
        <div
          onClick={() => setMobileSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-black/35 backdrop-blur-[1px] md:hidden"
        />
      )}

      {/* Left Sidebar (Slide-over drawer on mobile, static column on md+) */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-[#e6e6e3] flex flex-col justify-between transition-transform duration-200 ease-out md:static md:w-60 md:shrink-0 md:translate-x-0 ${
          mobileSidebarOpen ? "translate-x-0 shadow-2xl" : "-translate-x-full"
        }`}
      >
        <div className="p-3.5 space-y-3.5 overflow-y-auto">
          <div className="px-1 py-0.5 flex items-center justify-between">
            <Link
              href="/dashboard"
              onClick={() => setMobileSidebarOpen(false)}
            >
              <MiroBrandLogo size="sm" showWordmark />
            </Link>
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(false)}
              aria-label="Close sidebar"
              className="md:hidden w-7 h-7 rounded-[6px] hover:bg-[#f2f2f0] text-[#6e6e73] flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => setTeamMenuOpen((o) => !o)}
              className="w-full h-9 flex items-center justify-between px-2 rounded-[7px] border border-[#e4e4e0] bg-[#fafaf9] hover:bg-[#f2f2f0] transition cursor-pointer"
            >
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-5.5 h-5.5 rounded-[5px] bg-[#1c1c1e] text-white text-[11px] font-semibold flex items-center justify-center shrink-0">
                  {activeTeam?.name?.[0]?.toUpperCase() || "M"}
                </div>
                <p className="text-[13px] font-medium text-[#1c1c1e] truncate">
                  {activeTeam?.name || "Workspace"}
                </p>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-[#6e6e73] shrink-0" />
            </button>

            <AnimatePresence>
              {teamMenuOpen && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  className="absolute left-0 right-0 top-10.5 z-30 rounded-[10px] bg-white border border-[#e4e4e0] shadow-[0_10px_28px_rgba(15,23,42,0.1)] p-1 space-y-0.5"
                >
                  {teams.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setActiveTeamId(t.id);
                        setNav({ type: "home" });
                        setTeamMenuOpen(false);
                      }}
                      className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-[6px] text-[12.5px] font-medium hover:bg-[#f4f4f2] text-[#1c1c1e] cursor-pointer"
                    >
                      <span className="truncate">{t.name}</span>
                      {t.id === activeTeam?.id && (
                        <Check className="w-3.5 h-3.5 text-[#4262ff]" />
                      )}
                    </button>
                  ))}
                  <div className="border-t border-[#ecece9] pt-1 mt-1 space-y-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setTeamMenuOpen(false);
                        setShowTeamMembersModal(true);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-[6px] text-[12.5px] text-[#1c1c1e] hover:bg-[#f4f4f2] cursor-pointer"
                    >
                      <Users className="w-3.5 h-3.5 text-[#656871]" />
                      Team members
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTeamMenuOpen(false);
                        setShowNewTeamModal(true);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-[6px] text-[12.5px] text-[#4262ff] hover:bg-[#eef2ff] cursor-pointer"
                    >
                      <Building2 className="w-3.5 h-3.5" />
                      New team
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <button
            type="button"
            disabled={Boolean(creatingKey)}
            onClick={() => void handleCreateBoard("blank")}
            className="w-full h-8.5 px-3 rounded-[7px] bg-[#4262ff] hover:bg-[#3353ef] disabled:opacity-60 text-white font-medium text-[13px] flex items-center justify-center gap-1.5 transition cursor-pointer"
          >
            {creatingKey === "blank" ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Plus className="w-3.5 h-3.5" />
            )}
            New board
          </button>

          <nav className="space-y-0.5 text-[13px]">
            {(
              [
                {
                  id: "home",
                  label: "Boards",
                  icon: Home,
                  count: activeNonArchivedCount,
                },
                {
                  id: "inbox",
                  label: "My Tasks & Mentions",
                  icon: Inbox,
                  count: initialInboxItems.length,
                },
                {
                  id: "templates",
                  label: "Templates",
                  icon: LayoutTemplate,
                  count: marketplaceTemplates.length + BOARD_TEMPLATES.length,
                },
                {
                  id: "starred",
                  label: "Starred",
                  icon: Star,
                  count: starredIds.size,
                },
                {
                  id: "shared",
                  label: "Shared with me",
                  icon: Users,
                  count: guestBoards.length,
                },
                {
                  id: "trash",
                  label: "Trash",
                  icon: Trash2,
                  count: activeTeamBoards.filter((b) => b.is_archived).length,
                },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = nav.type === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setNav({ type: item.id });
                    setMobileSidebarOpen(false);
                  }}
                  className={`w-full h-8 flex items-center justify-between px-2.5 rounded-[7px] transition cursor-pointer ${
                    active
                      ? "bg-[#f2f2ef] text-[#1c1c1e] font-medium"
                      : "text-[#555861] hover:bg-[#f7f7f5] hover:text-[#1c1c1e]"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="w-3.5 h-3.5" strokeWidth={1.75} />
                    {item.label}
                  </span>
                  <span className="text-[11.5px] text-[#8e8e93] tabular-nums">
                    {item.count}
                  </span>
                </button>
              );
            })}

            <Link
              href="/explore"
              onClick={() => setMobileSidebarOpen(false)}
              className="w-full h-8 flex items-center justify-between px-2.5 rounded-[7px] text-[#555861] hover:bg-[#f7f7f5] hover:text-[#1c1c1e] transition"
            >
              <span className="flex items-center gap-2.5">
                <Globe className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Explore Community</span>
              </span>
              <span className="px-1.5 py-0.2 rounded bg-[#f2f2ef] text-[#555861] text-[10px] font-semibold">
                Hub
              </span>
            </Link>

            <button
              type="button"
              onClick={() => {
                setMobileSidebarOpen(false);
                setShowMcpModal(true);
              }}
              className="w-full h-8 flex items-center justify-between px-2.5 rounded-[7px] text-[#555861] hover:bg-[#f7f7f5] hover:text-[#1c1c1e] transition cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <AntigravityMark className="w-3.5 h-3.5" />
                <span>MCP &amp; Agents</span>
              </span>
              <span className="px-1.5 py-0.2 rounded bg-[#eef2ff] text-[#3859ff] text-[10px] font-semibold">
                Antigravity
              </span>
            </button>
          </nav>

          {/* Spaces */}
          <div className="pt-2.5 border-t border-[#ecece9]">
            <div className="flex items-center justify-between px-2 mb-1">
              <span className="text-[11.5px] font-medium text-[#6e6e73]">
                Spaces
              </span>
              <button
                type="button"
                onClick={() => setShowNewSpaceModal(true)}
                title="New space"
                className="w-6 h-6 rounded-[5px] hover:bg-[#f2f2f0] text-[#6e6e73] hover:text-[#1c1c1e] flex items-center justify-center transition cursor-pointer"
              >
                <FolderPlus className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-0.5 max-h-48 overflow-y-auto">
              {teamSpaces.length === 0 ? (
                <p className="text-[12px] text-[#8e8e93] px-2 py-1">
                  No spaces yet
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
                      onClick={() => {
                        setNav({ type: "space", spaceId: sp.id });
                        setMobileSidebarOpen(false);
                      }}
                      className={`w-full h-8 flex items-center justify-between px-2.5 rounded-[7px] text-[13px] transition cursor-pointer ${
                        active
                          ? "bg-[#f2f2ef] text-[#1c1c1e] font-medium"
                          : "text-[#555861] hover:bg-[#f7f7f5] hover:text-[#1c1c1e]"
                      }`}
                    >
                      <span className="flex items-center gap-2 truncate">
                        <span className="w-4 text-center text-xs text-[#6e6e73] font-mono">
                          {sp.icon}
                        </span>
                        <span className="truncate">{sp.name}</span>
                      </span>
                      <span className="text-[11.5px] text-[#8e8e93] tabular-nums">
                        {count}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {activeTeam && (
            <WorkspaceBackupAndPwa
              teamId={activeTeam.id}
              teamName={activeTeam.name}
              userId={profile.id}
              authorName={profile.full_name || profile.email || "Memo User"}
              onRestored={() => router.refresh()}
            />
          )}
        </div>

        {/* Bottom Account Row */}
        <div className="p-3.5 border-t border-[#ecece9]">
          <div className="flex items-center justify-between gap-1.5">
            <button
              type="button"
              onClick={() => {
                setMobileSidebarOpen(false);
                setShowProfileSettingsModal(true);
              }}
              title="Edit profile, avatar & canvas preferences"
              className="flex items-center gap-2 min-w-0 flex-1 text-left rounded-[7px] p-1 -ml-1 hover:bg-[#f4f4f1] transition cursor-pointer"
            >
              {profile.avatar_url ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={profile.avatar_url}
                  alt={profile.full_name || "Profile"}
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 rounded-full object-cover border shrink-0"
                  style={{ borderColor: profile.avatar_color || "#e4e4e0" }}
                />
              ) : (
                <div
                  className="w-7 h-7 rounded-full text-white text-[11px] font-semibold flex items-center justify-center shrink-0"
                  style={{ backgroundColor: profile.avatar_color || "#1c1c1e" }}
                >
                  {(profile.full_name || profile.email || "U")[0].toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-[12.5px] font-medium text-[#1c1c1e] truncate">
                  {profile.full_name || "Creator"}
                </p>
                <p className="text-[11px] text-[#6e6e73] truncate">
                  {profile.role_title || profile.email}
                </p>
              </div>
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileSidebarOpen(false);
                setShowProfileSettingsModal(true);
              }}
              title="Account & canvas preferences"
              className="w-7 h-7 rounded-[6px] flex items-center justify-center text-[#8e8e93] hover:text-[#1c1c1e] hover:bg-[#f2f2f0] transition cursor-pointer shrink-0"
            >
              <Settings className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              title="Sign out"
              className="w-7 h-7 rounded-[6px] flex items-center justify-center text-[#8e8e93] hover:text-[#1c1c1e] hover:bg-[#f2f2f0] transition cursor-pointer shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0">
        <header className="h-14 bg-white border-b border-[#e6e6e3] px-3.5 sm:px-6 flex items-center justify-between gap-2.5 sm:gap-4 sticky top-0 z-20">
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(true)}
            aria-label="Open workspace menu"
            className="md:hidden w-9 h-9 rounded-[8px] border border-[#e4e4e0] bg-white hover:bg-[#f5f5f3] flex items-center justify-center text-[#1c1c1e] shrink-0 cursor-pointer"
          >
            <Menu className="w-4 h-4" />
          </button>

          <div className="relative flex-1 max-w-sm min-w-0">
            <Search className="w-3.5 h-3.5 text-[#8e8e93] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search boards..."
              className="w-full h-9 sm:h-8 pl-8.5 pr-3 sm:pr-12 text-[16px] sm:text-[13px] rounded-[7px] bg-[#f4f4f2] border border-transparent focus:bg-white focus:border-[#dcdcd8] focus:outline-none transition"
            />
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="hidden sm:inline-flex items-center absolute right-1.5 top-1/2 -translate-y-1/2 h-5 px-1.5 rounded-[4px] bg-white border border-[#e4e4e0] text-[10.5px] font-mono text-[#6e6e73] hover:text-[#1c1c1e] cursor-pointer"
            >
              ⌘K
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={Boolean(creatingKey)}
              onClick={() => void handleCreateBoard("blank")}
              className="md:hidden inline-flex items-center gap-1 h-9 px-3 rounded-[7px] bg-[#4262ff] hover:bg-[#3353ef] disabled:opacity-60 text-white text-xs font-medium transition cursor-pointer"
            >
              {creatingKey === "blank" ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Plus className="w-3.5 h-3.5" />
              )}
              <span>New</span>
            </button>

            <button
              type="button"
              onClick={() => setShowMcpModal(true)}
              className="hidden sm:inline-flex items-center gap-1.5 h-8 px-2.5 rounded-[7px] border border-[#dce2ff] bg-[#f6f8ff] hover:bg-[#eef2ff] text-[12.5px] font-medium text-[#1c1c1e] transition cursor-pointer"
            >
              <AntigravityMark className="w-3.5 h-3.5" />
              <span>MCP &amp; Agents</span>
            </button>

            <button
              type="button"
              onClick={() => importTemplateInputRef.current?.click()}
              className="hidden md:inline-flex items-center gap-1.5 h-8 px-2.5 rounded-[7px] border border-[#e4e4e0] bg-white hover:bg-[#f5f5f3] text-[12.5px] font-medium text-[#1c1c1e] transition cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-[#656871]" />
              <span>Import JSON</span>
            </button>

            <button
              type="button"
              onClick={() => setShowTeamMembersModal(true)}
              className="hidden sm:inline-flex items-center gap-1.5 h-8 px-2.5 rounded-[7px] border border-[#e4e4e0] bg-white hover:bg-[#f5f5f3] text-[12.5px] font-medium text-[#1c1c1e] transition cursor-pointer"
            >
              <Users className="w-3.5 h-3.5 text-[#656871]" />
              <span>Members</span>
            </button>

            <NotificationBell userId={profile.id} />
          </div>
        </header>

        <div className="flex-1 p-4 sm:p-7 space-y-6 sm:space-y-7 overflow-y-auto">
          {highlightedTemplate && (
            <div className="rounded-[10px] bg-white border border-[#e4e4e0] p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                {highlightedTemplate.thumbnail_url && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={highlightedTemplate.thumbnail_url}
                    alt={highlightedTemplate.title}
                    className="w-20 h-13 rounded-[6px] object-cover border border-[#e4e4e0] shrink-0"
                  />
                )}
                <div>
                  <p className="text-[11.5px] text-[#6e6e73]">Shared template</p>
                  <h3 className="text-[15px] font-semibold text-[#1c1c1e]">
                    {highlightedTemplate.title}
                  </h3>
                  <p className="text-xs text-[#656871]">
                    by {highlightedTemplate.creator_name}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  void handleUseMarketplaceTemplate(highlightedTemplate)
                }
                className="h-8 px-3.5 rounded-[7px] bg-[#4262ff] hover:bg-[#3353ef] text-white text-xs font-medium cursor-pointer shrink-0"
              >
                Use template
              </button>
            </div>
          )}

          {nav.type === "inbox" ? (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h1 className="text-lg font-semibold text-[#1c1c1e]">
                    My Tasks &amp; Mentions
                  </h1>
                  <p className="text-[13px] text-[#656871] mt-0.5">
                    Unresolved @mentions, open comments, and active board action items across all your boards.
                  </p>
                </div>

                <div className="inline-flex items-center p-1 rounded-lg bg-[#f2f2ef] border border-[#e4e4e0] self-start">
                  {(
                    [
                      { key: "all", label: "All" },
                      { key: "mentions", label: "@Mentions" },
                      { key: "tasks", label: "Action Items" },
                      { key: "comments", label: "Comments" },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setInboxFilter(tab.key)}
                      className={`h-7 px-2.5 rounded-md text-[12px] font-medium transition cursor-pointer ${
                        inboxFilter === tab.key
                          ? "bg-white text-[#1c1c1e] shadow-2xs"
                          : "text-[#656871] hover:text-[#1c1c1e]"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {(() => {
                const q = searchQuery.trim().toLowerCase();
                const visibleInbox = initialInboxItems.filter((item) => {
                  if (inboxFilter === "mentions" && item.kind !== "mention")
                    return false;
                  if (
                    inboxFilter === "tasks" &&
                    item.kind !== "kanban" &&
                    item.kind !== "table" &&
                    item.kind !== "checklist"
                  )
                    return false;
                  if (inboxFilter === "comments" && item.kind !== "comment")
                    return false;
                  if (!q) return true;
                  return (
                    item.title.toLowerCase().includes(q) ||
                    item.preview.toLowerCase().includes(q) ||
                    item.boardTitle.toLowerCase().includes(q)
                  );
                });

                if (visibleInbox.length === 0) {
                  return (
                    <div className="rounded-[10px] border border-dashed border-[#dcdcd8] bg-white py-14 px-6 text-center">
                      <p className="font-medium text-[13.5px] text-[#1c1c1e]">
                        All caught up
                      </p>
                      <p className="text-xs text-[#6e6e73] mt-1 max-w-sm mx-auto">
                        Mentions in board comments, Kanban cards, Table tasks, and Doc checklists will automatically appear here.
                      </p>
                    </div>
                  );
                }

                return (
                  <div className="rounded-[12px] border border-[#e4e4e0] bg-white divide-y divide-[#ecece9] overflow-hidden">
                    {visibleInbox.map((item) => {
                      const targetHref = `/board/${item.boardId}${
                        item.widgetId
                          ? `?widget=${encodeURIComponent(item.widgetId)}`
                          : item.commentId
                            ? `?comment=${encodeURIComponent(item.commentId)}`
                            : ""
                      }`;
                      const Icon =
                        item.kind === "mention"
                          ? AtSign
                          : item.kind === "comment"
                            ? MessageSquare
                            : CheckSquare;
                      return (
                        <Link
                          key={item.id}
                          href={targetHref}
                          className="flex items-start sm:items-center justify-between gap-3 px-4 py-3 hover:bg-[#fafaf8] transition group"
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            <div
                              className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                                item.kind === "mention"
                                  ? "bg-[#eef2ff] text-[#3859ff]"
                                  : item.kind === "comment"
                                    ? "bg-amber-50 text-amber-700"
                                    : "bg-emerald-50 text-emerald-700"
                              }`}
                            >
                              <Icon className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-[13px] font-semibold text-[#1c1c1e] truncate max-w-[320px] sm:max-w-[460px]">
                                  {item.title}
                                </span>
                                {item.badge && (
                                  <span className="px-1.5 py-0.5 rounded bg-[#f2f2ef] text-[10.5px] font-medium text-[#555861]">
                                    {item.badge}
                                  </span>
                                )}
                              </div>
                              <p className="text-[12px] text-[#656871] truncate mt-0.5">
                                {item.preview}
                              </p>
                              <p className="text-[11px] text-[#8e8e93] mt-0.5">
                                {item.boardTitle} ·{" "}
                                {new Date(item.updatedAt).toLocaleDateString(
                                  "en-US",
                                  { month: "short", day: "numeric" }
                                )}
                              </p>
                            </div>
                          </div>
                          <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#3859ff] opacity-80 group-hover:opacity-100 shrink-0">
                            <span className="hidden sm:inline">Jump to board</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                );
              })()}
            </div>
          ) : nav.type === "templates" ? (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h1 className="text-lg font-semibold text-[#1c1c1e]">
                    Templates
                  </h1>
                  <p className="text-[13px] text-[#656871] mt-0.5">
                    Start from an official layout, community board, or portable{" "}
                    <code>.memo-template.json</code> file.
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => importTemplateInputRef.current?.click()}
                    className="h-8 px-3 rounded-[7px] border border-[#e4e4e0] bg-white hover:bg-[#f5f5f3] text-xs font-medium text-[#1c1c1e] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#656871]" />
                    <span>Import JSON</span>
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
                      className="h-8 px-3 rounded-[7px] bg-[#4262ff] hover:bg-[#3353ef] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Globe className="w-3.5 h-3.5" />
                      <span>Publish board</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Built-in Starter Templates */}
              <section className="space-y-2.5">
                <h2 className="text-[12.5px] font-medium text-[#6e6e73]">
                  Starter layouts
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                  {BOARD_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.key}
                      type="button"
                      disabled={Boolean(creatingKey)}
                      onClick={() => void handleCreateBoard(tpl.key)}
                      className="group text-left rounded-[10px] bg-white border border-[#e4e4e0] p-2.5 hover:border-[#b8b8b2] transition cursor-pointer flex flex-col justify-between"
                    >
                      <div>
                        <div className="h-16 rounded-[6px] bg-[#fafaf9] border border-[#ecece9] mb-2 flex items-center justify-center overflow-hidden">
                          {creatingKey === tpl.key ? (
                            <Loader2 className="w-4 h-4 animate-spin text-[#4262ff]" />
                          ) : (
                            <StarterTemplateSchematic templateKey={tpl.key} />
                          )}
                        </div>
                        <p className="text-[13px] font-medium text-[#1c1c1e] group-hover:text-[#4262ff] transition line-clamp-1">
                          {tpl.name}
                        </p>
                        <p className="text-[11.5px] text-[#6e6e73] mt-0.5 line-clamp-1">
                          {tpl.category}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </section>

              {/* Community Templates */}
              <section className="space-y-3 pt-3 border-t border-[#ecece9]">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-[12.5px] font-medium text-[#6e6e73]">
                    Community templates
                  </h2>
                  <div className="inline-flex rounded-[7px] bg-[#f3f3f1] p-0.5 text-xs">
                    {(
                      [
                        { id: "all", label: "All" },
                        { id: "mine", label: "Published by me" },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setTemplateFilter(tab.id)}
                        className={`h-6.5 px-2.5 rounded-[5px] font-medium transition cursor-pointer ${
                          templateFilter === tab.id
                            ? "bg-white text-[#1c1c1e] shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
                            : "text-[#656871] hover:text-[#1c1c1e]"
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                {filteredMarketplaceTemplates.length === 0 ? (
                  <div className="rounded-[10px] border border-dashed border-[#dcdcd8] bg-white py-10 px-6 text-center space-y-1">
                    <p className="text-[13.5px] font-medium text-[#1c1c1e]">
                      No community templates found
                    </p>
                    <p className="text-xs text-[#6e6e73] max-w-md mx-auto">
                      Open any board menu and choose Export / Publish template to
                      share a reusable layout.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                    {filteredMarketplaceTemplates.map((tpl) =>
                      renderMarketplaceTemplateCard(tpl)
                    )}
                  </div>
                )}
              </section>
            </div>
          ) : (
            <>
              {currentSpace ? (
                <div className="pb-4 border-b border-[#ecece9] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-[6px] bg-[#f2f2ef] border border-[#e4e4e0] font-mono text-xs flex items-center justify-center text-[#555861]">
                        {currentSpace.icon}
                      </span>
                      <h1 className="text-lg font-semibold text-[#1c1c1e]">
                        {currentSpace.name}
                      </h1>
                    </div>
                    {currentSpace.description && (
                      <p className="text-[13px] text-[#656871] mt-1">
                        {currentSpace.description}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleCreateBoard("blank")}
                      className="h-8 px-3 rounded-[7px] bg-[#4262ff] hover:bg-[#3353ef] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      New board
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteSpace(currentSpace.id)}
                      title="Delete space (boards are kept)"
                      className="w-8 h-8 rounded-[7px] border border-[#e4e4e0] bg-white text-[#6e6e73] hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center transition cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ) : (
                nav.type === "home" && (
                  <section className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h2 className="text-[12.5px] font-medium text-[#6e6e73]">
                        Start from a template
                      </h2>
                      <button
                        type="button"
                        onClick={() => setNav({ type: "templates" })}
                        className="text-xs font-medium text-[#4262ff] hover:underline cursor-pointer"
                      >
                        Browse all templates
                      </button>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                      {BOARD_TEMPLATES.map((tpl) => (
                        <button
                          key={tpl.key}
                          type="button"
                          disabled={Boolean(creatingKey)}
                          onClick={() => void handleCreateBoard(tpl.key)}
                          className="group text-left rounded-[10px] bg-white border border-[#e4e4e0] p-2.5 hover:border-[#b8b8b2] transition cursor-pointer flex flex-col justify-between"
                        >
                          <div>
                            <div className="h-16 rounded-[6px] bg-[#fafaf9] border border-[#ecece9] mb-2 flex items-center justify-center overflow-hidden">
                              {creatingKey === tpl.key ? (
                                <Loader2 className="w-4 h-4 animate-spin text-[#4262ff]" />
                              ) : (
                                <StarterTemplateSchematic
                                  templateKey={tpl.key}
                                />
                              )}
                            </div>
                            <p className="text-[13px] font-medium text-[#1c1c1e] group-hover:text-[#4262ff] transition line-clamp-1">
                              {tpl.name}
                            </p>
                            <p className="text-[11.5px] text-[#6e6e73] mt-0.5 line-clamp-1">
                              {tpl.category}
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  </section>
                )
              )}

              {/* Boards Grid / List */}
              <section>
                <div className="flex flex-wrap items-center justify-between gap-2.5 mb-3.5">
                  <div className="flex items-center gap-2">
                    <h2 className="text-[16px] font-semibold text-[#1c1c1e]">
                      {nav.type === "home" && "Boards"}
                      {nav.type === "starred" && "Starred"}
                      {nav.type === "shared" && "Shared with me"}
                      {nav.type === "trash" && "Trash"}
                      {nav.type === "space" && "Boards"}
                    </h2>
                    <span className="text-[12px] text-[#8e8e93] tabular-nums">
                      ({filteredBoards.length})
                    </span>
                  </div>

                  {filteredBoards.length > 0 && (
                    <div className="flex items-center gap-1.5 sm:gap-2">
                      {/* Sort Selector */}
                      <div className="relative inline-flex items-center">
                        <ArrowUpDown className="w-3.5 h-3.5 text-[#6e6e73] absolute left-2.5 pointer-events-none" />
                        <select
                          aria-label="Sort boards"
                          value={sortBy}
                          onChange={(e) =>
                            setSortBy(
                              e.target.value as "updated" | "opened" | "alpha"
                            )
                          }
                          className="h-8 pl-7.5 pr-6 rounded-[7px] border border-[#e4e4e0] bg-white text-[12px] font-medium text-[#1c1c1e] focus:outline-none focus:border-[#4262ff] cursor-pointer appearance-none"
                        >
                          <option value="updated">Updated</option>
                          <option value="opened">Last opened</option>
                          <option value="alpha">A–Z</option>
                        </select>
                      </div>

                      {/* Grid / List View Switcher */}
                      <div className="inline-flex items-center rounded-[7px] border border-[#e4e4e0] bg-white p-0.5">
                        <button
                          type="button"
                          onClick={() => setViewMode("grid")}
                          title="Grid view"
                          className={`w-7 h-7 rounded-[5px] flex items-center justify-center transition cursor-pointer ${
                            viewMode === "grid"
                              ? "bg-[#f2f2ef] text-[#1c1c1e]"
                              : "text-[#8e8e93] hover:text-[#1c1c1e]"
                          }`}
                        >
                          <LayoutGrid className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setViewMode("list")}
                          title="Compact list view"
                          className={`w-7 h-7 rounded-[5px] flex items-center justify-center transition cursor-pointer ${
                            viewMode === "list"
                              ? "bg-[#f2f2ef] text-[#1c1c1e]"
                              : "text-[#8e8e93] hover:text-[#1c1c1e]"
                          }`}
                        >
                          <List className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {/* Bulk Select Toggle */}
                      <button
                        type="button"
                        onClick={() => {
                          if (bulkMode) clearBulkSelection();
                          else setBulkMode(true);
                        }}
                        className={`h-8 px-2.5 rounded-[7px] border text-[12px] font-medium inline-flex items-center gap-1.5 transition cursor-pointer ${
                          bulkMode
                            ? "border-[#4262ff] bg-[#eef2ff] text-[#4262ff]"
                            : "border-[#e4e4e0] bg-white hover:bg-[#f5f5f3] text-[#1c1c1e]"
                        }`}
                      >
                        <CheckSquare className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">
                          {bulkMode ? "Done" : "Select"}
                        </span>
                      </button>
                    </div>
                  )}
                </div>

                {filteredBoards.length === 0 ? (
                  <div className="rounded-[10px] border border-dashed border-[#dcdcd8] bg-white py-14 px-6 text-center">
                    <p className="font-medium text-[13.5px] text-[#1c1c1e]">
                      No boards here yet
                    </p>
                    <p className="text-xs text-[#6e6e73] mt-1 max-w-sm mx-auto">
                      {nav.type === "trash"
                        ? "Archived boards appear here."
                        : "Create a blank board or pick a template above."}
                    </p>
                    {nav.type !== "trash" && nav.type !== "shared" && (
                      <button
                        type="button"
                        onClick={() => void handleCreateBoard("blank")}
                        className="mt-3.5 h-8 px-3.5 rounded-[7px] bg-[#4262ff] hover:bg-[#3353ef] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        New board
                      </button>
                    )}
                  </div>
                ) : (
                  <>
                    <input
                      ref={thumbnailFileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        const targetId = thumbnailTargetBoardIdRef.current;
                        if (file && targetId) {
                          handleSelectThumbnailFile(targetId, file);
                        }
                      }}
                    />
                    {viewMode === "list" ? (
                      <div className="rounded-[10px] border border-[#e4e4e0] bg-white divide-y divide-[#ecece9] overflow-hidden">
                        {filteredBoards.map((board) => {
                          const isGuestBoard = board.team_id !== activeTeam?.id;
                          const isStarred = starredIds.has(board.id);
                          const isSelected = selectedBoardIds.has(board.id);
                          const boardSpace = spaces.find(
                            (s) => s.id === board.space_id
                          );
                          const liveSvgSrc = `/api/boards/${board.id}/svg?preview=1&v=${previewRevision}-${encodeURIComponent(board.updated_at)}`;

                          return (
                            <div
                              key={board.id}
                              onClick={() => {
                                if (bulkMode) toggleBoardSelection(board.id);
                              }}
                              className={`flex items-center justify-between gap-3 px-3.5 py-2.5 transition ${
                                bulkMode ? "cursor-pointer" : ""
                              } ${
                                isSelected
                                  ? "bg-[#eef2ff]/60"
                                  : "hover:bg-[#fafaf8]"
                              }`}
                            >
                              <div className="flex items-center gap-3 min-w-0 flex-1">
                                {bulkMode && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      toggleBoardSelection(board.id);
                                    }}
                                    className={`w-4.5 h-4.5 rounded-[5px] border flex items-center justify-center shrink-0 cursor-pointer ${
                                      isSelected
                                        ? "bg-[#4262ff] border-[#4262ff] text-white"
                                        : "border-[#c7c7c2] bg-white"
                                    }`}
                                  >
                                    {isSelected && <Check className="w-3 h-3" />}
                                  </button>
                                )}

                                <Link
                                  href={`/board/${board.id}`}
                                  onClick={(e) => {
                                    if (bulkMode) e.preventDefault();
                                  }}
                                  className="w-14 h-9 rounded-[6px] border border-[#ecece9] bg-[#fafaf9] overflow-hidden shrink-0 flex items-center justify-center"
                                >
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img
                                    src={board.thumbnail_url || liveSvgSrc}
                                    alt={board.title}
                                    loading="lazy"
                                    className={`w-full h-full ${
                                      board.thumbnail_url
                                        ? "object-cover"
                                        : "object-contain p-0.5"
                                    }`}
                                  />
                                </Link>

                                <div className="min-w-0 flex-1">
                                  <Link
                                    href={`/board/${board.id}`}
                                    onClick={(e) => {
                                      if (bulkMode) e.preventDefault();
                                    }}
                                    className="text-[13px] font-semibold text-[#1c1c1e] hover:text-[#4262ff] truncate block"
                                  >
                                    {board.title}
                                  </Link>
                                  <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[11px] text-[#6e6e73]">
                                    <span>
                                      {new Date(
                                        board.updated_at
                                      ).toLocaleDateString("en-US", {
                                        month: "short",
                                        day: "numeric",
                                      })}
                                    </span>
                                    {isGuestBoard && (
                                      <span className="px-1.5 py-0.2 rounded bg-[#eef2ff] text-[#3859ff] text-[10px] font-medium">
                                        Shared
                                      </span>
                                    )}
                                    {board.public_access !== "none" && (
                                      <span className="px-1.5 py-0.2 rounded bg-[#f2f2ef] text-[#555861] text-[10px] font-medium">
                                        Public
                                      </span>
                                    )}
                                    {boardSpace && (
                                      <span className="px-1.5 py-0.2 rounded bg-[#f2f2ef] text-[#555861] text-[10px] font-medium">
                                        {boardSpace.name}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    void handleToggleStar(board.id, e);
                                  }}
                                  className={`w-7 h-7 rounded-[6px] flex items-center justify-center transition cursor-pointer ${
                                    isStarred
                                      ? "text-amber-500"
                                      : "text-[#8e8e93] hover:text-[#1c1c1e] hover:bg-[#f2f2ef]"
                                  }`}
                                  title={isStarred ? "Unstar" : "Star"}
                                >
                                  <Star
                                    className={`w-3.5 h-3.5 ${isStarred ? "fill-current" : ""}`}
                                  />
                                </button>
                                {!bulkMode && (
                                  <Link
                                    href={`/board/${board.id}`}
                                    className="h-7 px-2.5 rounded-[6px] border border-[#e4e4e0] hover:bg-[#f2f2ef] text-[11.5px] font-medium text-[#1c1c1e] inline-flex items-center"
                                  >
                                    Open
                                  </Link>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                    {filteredBoards.map((board) => {
                      const isGuestBoard = board.team_id !== activeTeam?.id;
                      const isStarred = starredIds.has(board.id);
                      const isSelected = selectedBoardIds.has(board.id);
                      const isUploadingThumb =
                        uploadingThumbnailBoardId === board.id;
                      const boardSpace = spaces.find(
                        (s) => s.id === board.space_id
                      );
                      const liveSvgSrc = `/api/boards/${board.id}/svg?preview=1&v=${previewRevision}-${encodeURIComponent(board.updated_at)}`;

                      return (
                        <div
                          key={board.id}
                          onClick={() => {
                            if (bulkMode) toggleBoardSelection(board.id);
                          }}
                          className={`group relative rounded-[10px] bg-white border transition flex flex-col justify-between ${
                            bulkMode ? "cursor-pointer" : ""
                          } ${
                            isSelected
                              ? "border-[#4262ff] ring-2 ring-[#4262ff]/20"
                              : "border-[#e4e4e0] hover:border-[#b8b8b2]"
                          }`}
                        >
                          {bulkMode && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleBoardSelection(board.id);
                              }}
                              aria-label={`Select ${board.title}`}
                              className={`absolute top-4 left-4 z-20 w-5 h-5 rounded-[6px] border shadow-xs flex items-center justify-center transition cursor-pointer ${
                                isSelected
                                  ? "bg-[#4262ff] border-[#4262ff] text-white"
                                  : "bg-white/95 border-[#c7c7c2] text-transparent hover:border-[#4262ff]"
                              }`}
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <Link
                            href={`/board/${board.id}`}
                            onClick={(e) => {
                              if (bulkMode) e.preventDefault();
                            }}
                            className="block p-2.5 pb-0"
                          >
                            <div
                              className="h-32 sm:h-30 rounded-[7px] relative overflow-hidden border border-[#ecece9] flex items-center justify-center bg-[#fafaf9]"
                              style={{
                                backgroundImage: board.thumbnail_url
                                  ? undefined
                                  : "radial-gradient(rgba(28,28,30,0.11) 1px, transparent 1px)",
                                backgroundSize: "14px 14px",
                              }}
                            >
                              {board.thumbnail_url ? (
                                /* eslint-disable-next-line @next/next/no-img-element */
                                <img
                                  src={board.thumbnail_url}
                                  alt={`${board.title} thumbnail`}
                                  loading="lazy"
                                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                                />
                              ) : (
                                /* eslint-disable-next-line @next/next/no-img-element */
                                <img
                                  src={liveSvgSrc}
                                  alt={`${board.title} live canvas preview`}
                                  loading="lazy"
                                  className="w-full h-full object-contain p-1.5 transition-transform duration-300 group-hover:scale-[1.02]"
                                />
                              )}

                              {isUploadingThumb && (
                                <div className="absolute inset-0 z-20 bg-white/75 backdrop-blur-[1px] flex items-center justify-center gap-1.5 text-xs font-medium text-[#1c1c1e]">
                                  <Loader2 className="w-4 h-4 animate-spin text-[#4262ff]" />
                                  <span>Updating...</span>
                                </div>
                              )}

                              <div className="absolute left-2 top-2 z-10 flex items-center gap-1">
                                {board.is_archived && (
                                  <span className="px-1.5 py-0.5 rounded-[4px] bg-[#1c1c1e]/80 text-white text-[10px] font-medium">
                                    Archived
                                  </span>
                                )}

                                {isGuestBoard && (
                                  <span
                                    title="Shared with you"
                                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[4px] bg-[#eef2ff]/95 border border-[#4262ff]/25 text-[#4262ff] text-[10px] font-semibold"
                                  >
                                    <Users className="w-2.5 h-2.5" />
                                    Shared
                                  </span>
                                )}

                                {board.public_access !== "none" && (
                                  <span
                                    title={`Public access: ${board.public_access}`}
                                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[4px] bg-white/90 border border-[#e4e4e0] text-[#555861] text-[10px] font-medium"
                                  >
                                    <Globe className="w-2.5 h-2.5" />
                                    Public
                                  </span>
                                )}
                              </div>

                              <div className="absolute right-2 top-2 z-10 flex items-center gap-1">
                                {!board.is_archived && !isGuestBoard && (
                                  <button
                                    type="button"
                                    onClick={(e) =>
                                      triggerBoardThumbnailPicker(board.id, e)
                                    }
                                    title="Upload custom thumbnail image"
                                    aria-label="Upload custom thumbnail image"
                                    className="w-6.5 h-6.5 rounded-[5px] bg-white/90 border border-[#e4e4e0] text-[#656871] hover:text-[#4262ff] hover:border-[#4262ff]/50 flex items-center justify-center transition cursor-pointer opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                                  >
                                    <ImagePlus className="w-3.5 h-3.5" />
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={(e) =>
                                    void handleToggleStar(board.id, e)
                                  }
                                  title={isStarred ? "Unstar" : "Star"}
                                  className={`w-6.5 h-6.5 rounded-[5px] flex items-center justify-center transition cursor-pointer ${
                                    isStarred
                                      ? "bg-white border border-[#e4e4e0] text-[#1c1c1e]"
                                      : "bg-white/90 border border-[#e4e4e0] text-[#8e8e93] opacity-100 sm:opacity-0 sm:group-hover:opacity-100 hover:text-[#1c1c1e]"
                                  }`}
                                >
                                  <Star
                                    className={`w-3.5 h-3.5 ${
                                      isStarred ? "fill-current" : ""
                                    }`}
                                  />
                                </button>
                              </div>
                            </div>
                          </Link>

                          <div className="p-3 flex items-start justify-between gap-2">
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
                                  className="w-full px-1.5 py-0.5 text-[13.5px] font-medium rounded-[5px] border border-[#4262ff] focus:outline-none"
                                />
                              ) : (
                                <Link
                                  href={`/board/${board.id}`}
                                  className="block font-medium text-[13.5px] text-[#1c1c1e] truncate hover:text-[#4262ff]"
                                >
                                  {board.title}
                                </Link>
                              )}

                              <div className="flex items-center gap-1.5 mt-0.5 text-[11.5px] text-[#6e6e73]">
                                {boardSpace && (
                                  <>
                                    <span className="truncate max-w-[115px]">
                                      {boardSpace.name}
                                    </span>
                                    <span>·</span>
                                  </>
                                )}
                                <span>
                                  {new Date(
                                    board.updated_at
                                  ).toLocaleDateString("en-US", {
                                    day: "numeric",
                                    month: "short",
                                  })}
                                </span>
                              </div>
                            </div>

                            <div className="relative">
                              <button
                                type="button"
                                onClick={() =>
                                  setOpenMenuBoardId((cur) =>
                                    cur === board.id ? null : board.id
                                  )
                                }
                                className="w-7 h-7 rounded-[6px] flex items-center justify-center text-[#8e8e93] hover:text-[#1c1c1e] hover:bg-[#f2f2f0] transition cursor-pointer"
                              >
                                <MoreHorizontal className="w-4 h-4" />
                              </button>

                              <AnimatePresence>
                                {openMenuBoardId === board.id && (
                                  <motion.div
                                    initial={{ opacity: 0, y: 4 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: 4 }}
                                    transition={{ duration: 0.12 }}
                                    className="absolute right-0 bottom-8 z-30 w-48 rounded-[10px] bg-white border border-[#e4e4e0] shadow-[0_10px_28px_rgba(15,23,42,0.12)] p-1 text-xs space-y-0.5"
                                  >
                                    {!board.is_archived ? (
                                      <>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setOpenMenuBoardId(null);
                                            setRenamingBoardId(board.id);
                                            setRenameText(board.title);
                                          }}
                                          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-[6px] hover:bg-[#f4f4f2] text-[#1c1c1e] cursor-pointer"
                                        >
                                          <Pencil className="w-3.5 h-3.5 text-[#656871]" />
                                          Rename
                                        </button>

                                        <button
                                          type="button"
                                          onClick={() =>
                                            void handleDuplicateBoard(board)
                                          }
                                          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-[6px] hover:bg-[#f4f4f2] text-[#1c1c1e] cursor-pointer"
                                        >
                                          <Copy className="w-3.5 h-3.5 text-[#656871]" />
                                          Duplicate
                                        </button>

                                        <button
                                          type="button"
                                          onClick={() => {
                                            void copyTextSafe(
                                              `${window.location.origin}/board/${board.id}`
                                            );
                                            setOpenMenuBoardId(null);
                                            showToast("Board link copied");
                                          }}
                                          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-[6px] hover:bg-[#f4f4f2] text-[#1c1c1e] cursor-pointer"
                                        >
                                          <Share2 className="w-3.5 h-3.5 text-[#656871]" />
                                          Copy link
                                        </button>

                                        <button
                                          type="button"
                                          onClick={() => {
                                            setOpenMenuBoardId(null);
                                            setPublishModalTarget({ board });
                                          }}
                                          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-[6px] hover:bg-[#f4f4f2] text-[#1c1c1e] cursor-pointer"
                                        >
                                          <Download className="w-3.5 h-3.5 text-[#656871]" />
                                          Publish template...
                                        </button>

                                        {!isGuestBoard && (
                                          <>
                                            <button
                                              type="button"
                                              onClick={() =>
                                                triggerBoardThumbnailPicker(
                                                  board.id
                                                )
                                              }
                                              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-[6px] hover:bg-[#f4f4f2] text-[#1c1c1e] cursor-pointer"
                                            >
                                              <ImagePlus className="w-3.5 h-3.5 text-[#656871]" />
                                              Upload thumbnail...
                                            </button>
                                            {board.thumbnail_url && (
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  void handleResetBoardThumbnail(
                                                    board.id
                                                  )
                                                }
                                                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-[6px] hover:bg-[#f4f4f2] text-[#555861] cursor-pointer"
                                              >
                                                <RotateCcw className="w-3.5 h-3.5 text-[#656871]" />
                                                Use live board preview
                                              </button>
                                            )}
                                          </>
                                        )}

                                        {teamSpaces.length > 0 &&
                                          !isGuestBoard && (
                                            <div className="border-t border-[#ecece9] pt-1 mt-1">
                                              <p className="px-2.5 py-1 text-[11px] text-[#8e8e93]">
                                                Move to space
                                              </p>
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  void handleAssignSpace(
                                                    board.id,
                                                    null
                                                  )
                                                }
                                                className="w-full text-left px-2.5 py-1 rounded-[6px] hover:bg-[#f4f4f2] text-[#555861] cursor-pointer"
                                              >
                                                None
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
                                                  className="w-full text-left px-2.5 py-1 rounded-[6px] hover:bg-[#f4f4f2] text-[#1c1c1e] truncate cursor-pointer"
                                                >
                                                  {sp.name}
                                                </button>
                                              ))}
                                            </div>
                                          )}

                                        {!isGuestBoard && (
                                          <div className="border-t border-[#ecece9] pt-1 mt-1">
                                            <button
                                              type="button"
                                              onClick={() =>
                                                void handleArchiveToggle(
                                                  board,
                                                  true
                                                )
                                              }
                                              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-[6px] hover:bg-rose-50 text-rose-600 cursor-pointer"
                                            >
                                              <Trash2 className="w-3.5 h-3.5" />
                                              Move to trash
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
                                          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-[6px] hover:bg-[#f4f4f2] text-[#1c1c1e] cursor-pointer"
                                        >
                                          <ArchiveRestore className="w-3.5 h-3.5" />
                                          Restore
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            void handlePermanentDelete(board.id)
                                          }
                                          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-[6px] hover:bg-rose-50 text-rose-600 cursor-pointer"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                          Delete permanently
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

                    {/* Floating Bulk Action Bar */}
                    <AnimatePresence>
                      {bulkMode && selectedBoardIds.size > 0 && (
                        <motion.div
                          initial={{ opacity: 0, y: 18 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: 14 }}
                          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 max-w-[calc(100vw-24px)] rounded-2xl bg-[#1c1c1e] text-white px-3.5 py-2.5 shadow-2xl border border-white/10 flex flex-wrap items-center gap-2 text-[12px]"
                        >
                          <span className="font-semibold px-1.5 tabular-nums">
                            {selectedBoardIds.size} selected
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedBoardIds(
                                new Set(filteredBoards.map((b) => b.id))
                              )
                            }
                            className="h-7 px-2 rounded-lg bg-white/10 hover:bg-white/18 text-[11.5px] font-medium cursor-pointer"
                          >
                            All ({filteredBoards.length})
                          </button>

                          <div className="h-4 w-px bg-white/15" />

                          <button
                            type="button"
                            disabled={bulkWorking}
                            onClick={() => void handleBulkStar()}
                            className="h-7 px-2.5 rounded-lg bg-white/10 hover:bg-white/18 text-[11.5px] font-medium inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Star className="w-3.5 h-3.5 text-amber-400" />
                            <span>Star</span>
                          </button>

                          {teamSpaces.length > 0 && nav.type !== "trash" && (
                            <select
                              aria-label="Bulk move to space"
                              disabled={bulkWorking}
                              defaultValue=""
                              onChange={(e) => {
                                const val = e.target.value;
                                e.target.value = "";
                                if (val === "__none__") {
                                  void handleBulkMoveToSpace(null);
                                } else if (val) {
                                  void handleBulkMoveToSpace(val);
                                }
                              }}
                              className="h-7 px-2 rounded-lg bg-white/10 hover:bg-white/18 text-white text-[11.5px] font-medium cursor-pointer focus:outline-none"
                            >
                              <option value="" className="text-[#1c1c1e]">
                                Move to space...
                              </option>
                              <option value="__none__" className="text-[#1c1c1e]">
                                No space
                              </option>
                              {teamSpaces.map((sp) => (
                                <option
                                  key={sp.id}
                                  value={sp.id}
                                  className="text-[#1c1c1e]"
                                >
                                  {sp.name}
                                </option>
                              ))}
                            </select>
                          )}

                          {nav.type === "trash" ? (
                            <>
                              <button
                                type="button"
                                disabled={bulkWorking}
                                onClick={() => void handleBulkArchiveToggle(false)}
                                className="h-7 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11.5px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <ArchiveRestore className="w-3.5 h-3.5" />
                                <span>Restore</span>
                              </button>
                              <button
                                type="button"
                                disabled={bulkWorking}
                                onClick={() => void handleBulkPermanentDelete()}
                                className="h-7 px-2.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11.5px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Delete</span>
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              disabled={bulkWorking}
                              onClick={() => void handleBulkArchiveToggle(true)}
                              className="h-7 px-2.5 rounded-lg bg-rose-600/90 hover:bg-rose-600 text-white text-[11.5px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Archive</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={clearBulkSelection}
                            className="w-7 h-7 rounded-lg hover:bg-white/15 flex items-center justify-center cursor-pointer"
                            title="Cancel selection"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </>
                )}
              </section>
            </>
          )}
        </div>
      </main>

      <AnimatePresence>
        {cropDraft && (
          <ThumbnailCropModal
            file={cropDraft.file}
            boardTitle={cropDraft.boardTitle}
            saving={uploadingThumbnailBoardId === cropDraft.boardId}
            onConfirm={(cropped) =>
              void handleSaveCroppedBoardThumbnail(cropDraft.boardId, cropped)
            }
            onCancel={() => setCropDraft(null)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {publishModalTarget && (
          <PublishTemplateModal
            board={publishModalTarget.board}
            userId={profile.id}
            creatorName={profile.full_name || profile.email || "Creator"}
            existingTemplate={publishModalTarget.existingTemplate}
            onPublished={(saved) => {
              setMarketplaceTemplates((prev) => {
                const exists = prev.some((t) => t.id === saved.id);
                return exists
                  ? prev.map((t) => (t.id === saved.id ? saved : t))
                  : [saved, ...prev];
              });
              showToast(`Published "${saved.title}"`);
            }}
            onClose={() => setPublishModalTarget(null)}
          />
        )}
      </AnimatePresence>

      {/* Command Palette (Cmd+K) */}
      <AnimatePresence>
        {cmdOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setCmdOpen(false)}
            className="fixed inset-0 z-50 bg-black/35 flex items-start justify-center pt-24 p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.97, y: -6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98, y: -4 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-[12px] bg-white border border-[#e4e4e0] shadow-[0_16px_48px_rgba(15,23,42,0.16)] overflow-hidden"
            >
              <div className="px-3.5 h-11 border-b border-[#ecece9] flex items-center gap-2.5">
                <Command className="w-3.5 h-3.5 text-[#6e6e73]" />
                <input
                  type="text"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Jump to board or create from template..."
                  className="flex-1 text-[13px] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setCmdOpen(false)}
                  className="w-6 h-6 rounded-[5px] hover:bg-[#f3f3f1] flex items-center justify-center text-[#8e8e93]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="max-h-76 overflow-y-auto p-1.5 space-y-0.5 text-xs">
                <p className="px-2.5 py-1 text-[11px] text-[#8e8e93]">Create</p>
                {BOARD_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.key}
                    type="button"
                    onClick={() => {
                      setCmdOpen(false);
                      void handleCreateBoard(tpl.key);
                    }}
                    className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-[6px] hover:bg-[#f4f4f2] text-left text-[#1c1c1e] cursor-pointer"
                  >
                    <span>New {tpl.name}</span>
                    <span className="text-[11px] text-[#8e8e93]">
                      {tpl.category}
                    </span>
                  </button>
                ))}

                <p className="px-2.5 pt-2 py-1 text-[11px] text-[#8e8e93]">
                  Boards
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
                      className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-[6px] hover:bg-[#f4f4f2] text-left text-[#1c1c1e] cursor-pointer"
                    >
                      <span className="truncate">{b.title}</span>
                      <span className="text-[11px] text-[#8e8e93]">Open</span>
                    </button>
                  ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* New Space Modal */}
      <AnimatePresence>
        {showNewSpaceModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowNewSpaceModal(false)}
            className="fixed inset-0 z-50 bg-black/35 flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.97, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98, y: 6 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[400px] rounded-[12px] bg-white border border-[#e4e4e0] shadow-[0_16px_48px_rgba(15,23,42,0.16)] p-5"
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-[15px] text-[#1c1c1e]">
                  New space
                </h3>
                <button
                  type="button"
                  onClick={() => setShowNewSpaceModal(false)}
                  className="w-7 h-7 rounded-[6px] hover:bg-[#f3f3f1] flex items-center justify-center text-[#6e6e73]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form
                onSubmit={(e) => void handleCreateSpace(e)}
                className="space-y-3.5"
              >
                <div>
                  <label className="block text-[12px] font-medium text-[#3a3a3c] mb-1.5">
                    Symbol
                  </label>
                  <div className="flex gap-1.5 flex-wrap">
                    {SPACE_ICONS.map((ic) => (
                      <button
                        key={ic}
                        type="button"
                        onClick={() => setNewSpaceIcon(ic)}
                        className={`w-8 h-8 rounded-[6px] font-mono text-xs flex items-center justify-center border transition cursor-pointer ${
                          newSpaceIcon === ic
                            ? "border-[#4262ff] bg-[#eef2ff] text-[#4262ff]"
                            : "border-[#e4e4e0] hover:bg-[#f5f5f3] text-[#555861]"
                        }`}
                      >
                        {ic}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#3a3a3c] mb-1">
                    Name
                  </label>
                  <input
                    type="text"
                    required
                    value={newSpaceName}
                    onChange={(e) => setNewSpaceName(e.target.value)}
                    placeholder="Q2 Platform Architecture"
                    className="w-full h-9 px-3 text-[13px] rounded-[7px] border border-[#dcdcd8] focus:outline-none focus:border-[#4262ff]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#3a3a3c] mb-1">
                    Description (optional)
                  </label>
                  <textarea
                    rows={2}
                    value={newSpaceDesc}
                    onChange={(e) => setNewSpaceDesc(e.target.value)}
                    placeholder="Project scope and shared boards..."
                    className="w-full px-3 py-2 text-[13px] rounded-[7px] border border-[#dcdcd8] focus:outline-none focus:border-[#4262ff]"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowNewSpaceModal(false)}
                    className="h-8 px-3 rounded-[7px] text-xs font-medium text-[#555861] hover:bg-[#f3f3f1] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="h-8 px-3.5 rounded-[7px] text-xs font-medium bg-[#4262ff] hover:bg-[#3353ef] text-white cursor-pointer"
                  >
                    Create space
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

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

      {/* New Team Modal */}
      <AnimatePresence>
        {showNewTeamModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowNewTeamModal(false)}
            className="fixed inset-0 z-50 bg-black/35 flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.97, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98, y: 6 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[380px] rounded-[12px] bg-white border border-[#e4e4e0] shadow-[0_16px_48px_rgba(15,23,42,0.16)] p-5"
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-[15px] text-[#1c1c1e]">
                  New team
                </h3>
                <button
                  type="button"
                  onClick={() => setShowNewTeamModal(false)}
                  className="w-7 h-7 rounded-[6px] hover:bg-[#f3f3f1] flex items-center justify-center text-[#6e6e73]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form
                onSubmit={(e) => void handleCreateTeam(e)}
                className="space-y-3.5"
              >
                <div>
                  <label className="block text-[12px] font-medium text-[#3a3a3c] mb-1">
                    Team name
                  </label>
                  <input
                    type="text"
                    required
                    value={newTeamName}
                    onChange={(e) => setNewTeamName(e.target.value)}
                    placeholder="Acme Engineering"
                    className="w-full h-9 px-3 text-[13px] rounded-[7px] border border-[#dcdcd8] focus:outline-none focus:border-[#4262ff]"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowNewTeamModal(false)}
                    className="h-8 px-3 rounded-[7px] text-xs font-medium text-[#555861] hover:bg-[#f3f3f1] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="h-8 px-3.5 rounded-[7px] text-xs font-medium bg-[#4262ff] hover:bg-[#3353ef] text-white cursor-pointer"
                  >
                    Create team
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* First-Time Workspace Setup */}
      <AnimatePresence>
        {showOnboarding && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.97, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98, y: 6 }}
              className="w-full max-w-[440px] rounded-[12px] bg-white border border-[#e4e4e0] shadow-[0_16px_48px_rgba(15,23,42,0.16)] p-6"
            >
              <h3 className="text-[17px] font-semibold text-[#1c1c1e]">
                Welcome to Memo
              </h3>
              <p className="text-[13px] text-[#656871] mt-1">
                Select your primary role and workflow.
              </p>

              <form
                onSubmit={(e) => void handleCompleteOnboarding(e)}
                className="mt-4 space-y-4"
              >
                <div>
                  <label className="block text-[12px] font-medium text-[#3a3a3c] mb-1.5">
                    Role
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {[
                      "Product Management",
                      "Software Engineering",
                      "Product Design",
                      "Operations & Agile",
                    ].map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setOnboardRole(r)}
                        className={`h-8.5 px-2.5 rounded-[7px] border text-xs font-medium text-left transition cursor-pointer ${
                          onboardRole === r
                            ? "border-[#4262ff] bg-[#eef2ff] text-[#4262ff]"
                            : "border-[#e4e4e0] hover:bg-[#f5f5f3] text-[#1c1c1e]"
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[12px] font-medium text-[#3a3a3c] mb-1.5">
                    Primary workflow
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {[
                      "System Architecture & Flows",
                      "Brainstorming & Ideation",
                      "Sprint Planning",
                      "Slide Presentations",
                    ].map((u) => (
                      <button
                        key={u}
                        type="button"
                        onClick={() => setOnboardUseCase(u)}
                        className={`h-8.5 px-2.5 rounded-[7px] border text-xs font-medium text-left transition cursor-pointer ${
                          onboardUseCase === u
                            ? "border-[#4262ff] bg-[#eef2ff] text-[#4262ff]"
                            : "border-[#e4e4e0] hover:bg-[#f5f5f3] text-[#1c1c1e]"
                        }`}
                      >
                        {u}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full h-9 rounded-[8px] bg-[#4262ff] hover:bg-[#3353ef] text-white font-medium text-[13px] transition cursor-pointer"
                >
                  Continue to workspace
                </button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <McpAgentsModal
        open={showMcpModal}
        onClose={() => setShowMcpModal(false)}
      />

      <AnimatePresence>
        {showProfileSettingsModal && (
          <ProfileSettingsModal
            profile={profile}
            onClose={() => setShowProfileSettingsModal(false)}
            onProfileUpdated={(updated) => {
              setProfile(updated);
              showToast("Profile & preferences updated");
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
