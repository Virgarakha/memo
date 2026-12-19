"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  Camera,
  Check,
  Grid3x3,
  Loader2,
  MousePointer2,
  Palette,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  User,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { BOARD_THEME_LIST } from "@/lib/board-themes";
import {
  loadUserPreferences,
  saveUserPreferences,
  type GridPatternPreference,
  type MemoUserPreferences,
  type ScrollWheelMode,
} from "@/lib/user-preferences";
import { generateUuid } from "@/lib/id";
import type { Profile } from "@/types/memo";

interface ProfileSettingsModalProps {
  profile: Profile;
  onClose: () => void;
  onProfileUpdated: (updated: Profile) => void;
  onPreferencesUpdated?: (prefs: MemoUserPreferences) => void;
}

const ACCENT_COLORS = [
  "#3859ff",
  "#0f766e",
  "#e11d48",
  "#d97706",
  "#7c3aed",
  "#0284c7",
  "#16a34a",
  "#1c1c1e",
];

const CROP_VIEWPORT = 200;
const AVATAR_EXPORT_SIZE = 256;

export default function ProfileSettingsModal({
  profile,
  onClose,
  onProfileUpdated,
  onPreferencesUpdated,
}: ProfileSettingsModalProps) {
  const supabase = createClient();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cropImgRef = useRef<HTMLImageElement | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const [activeTab, setActiveTab] = useState<"profile" | "preferences">("profile");
  const [fullName, setFullName] = useState(profile.full_name || "");
  const [roleTitle, setRoleTitle] = useState(profile.role_title || "");
  const [avatarColor, setAvatarColor] = useState(profile.avatar_color || "#3859ff");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(profile.avatar_url ?? null);

  // Inline 1:1 Avatar Cropper state
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [cropSrc, setCropSrc] = useState<string>("");
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [cropZoom, setCropZoom] = useState<number>(1);
  const [cropOffset, setCropOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDraggingCrop, setIsDraggingCrop] = useState(false);
  const [applyingCrop, setApplyingCrop] = useState(false);

  // Canvas Preferences state
  const [prefs, setPrefs] = useState<MemoUserPreferences>(() => loadUserPreferences());

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (!cropFile) return;
    let active = true;
    const reader = new FileReader();
    reader.onload = () => {
      if (active && typeof reader.result === "string") {
        setCropSrc(reader.result);
      }
    };
    reader.readAsDataURL(cropFile);
    return () => {
      active = false;
      reader.abort();
    };
  }, [cropFile]);

  const coverScale =
    naturalSize.w > 0 && naturalSize.h > 0
      ? Math.max(CROP_VIEWPORT / naturalSize.w, CROP_VIEWPORT / naturalSize.h)
      : 1;
  const renderedW = naturalSize.w * coverScale * cropZoom;
  const renderedH = naturalSize.h * coverScale * cropZoom;

  function clampCropOffset(nx: number, ny: number, z = cropZoom) {
    const rw = naturalSize.w * coverScale * z;
    const rh = naturalSize.h * coverScale * z;
    const maxX = Math.max(0, (rw - CROP_VIEWPORT) / 2);
    const maxY = Math.max(0, (rh - CROP_VIEWPORT) / 2);
    return {
      x: Math.max(-maxX, Math.min(maxX, nx)),
      y: Math.max(-maxY, Math.min(maxY, ny)),
    };
  }

  function handleSelectAvatarFile(file: File | null) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setErrorMsg("Please choose an image file (PNG, JPG, WebP).");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setErrorMsg("Image is too large (max 10 MB).");
      return;
    }
    setErrorMsg(null);
    setNaturalSize({ w: 0, h: 0 });
    setCropZoom(1);
    setCropOffset({ x: 0, y: 0 });
    setCropSrc("");
    setCropFile(file);
  }

  async function handleConfirmAvatarCrop() {
    const img = cropImgRef.current;
    if (!img || naturalSize.w === 0 || naturalSize.h === 0) return;
    setApplyingCrop(true);
    setErrorMsg(null);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = AVATAR_EXPORT_SIZE;
      canvas.height = AVATAR_EXPORT_SIZE;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas unavailable");

      const totalScale = coverScale * cropZoom;
      const imgLeftInFrame = (CROP_VIEWPORT - renderedW) / 2 + cropOffset.x;
      const imgTopInFrame = (CROP_VIEWPORT - renderedH) / 2 + cropOffset.y;

      const srcX = Math.max(0, -imgLeftInFrame / totalScale);
      const srcY = Math.max(0, -imgTopInFrame / totalScale);
      const srcW = Math.min(naturalSize.w - srcX, CROP_VIEWPORT / totalScale);
      const srcH = Math.min(naturalSize.h - srcY, CROP_VIEWPORT / totalScale);

      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, AVATAR_EXPORT_SIZE, AVATAR_EXPORT_SIZE);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(
        img,
        srcX,
        srcY,
        srcW,
        srcH,
        0,
        0,
        AVATAR_EXPORT_SIZE,
        AVATAR_EXPORT_SIZE
      );

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), "image/webp", 0.88)
      );
      const dataUrl = canvas.toDataURL("image/jpeg", 0.86);

      let finalUrl = dataUrl;
      if (blob) {
        const storagePath = `avatars/${profile.id}/${generateUuid()}.webp`;
        const { error: uploadErr } = await supabase.storage
          .from("board-assets")
          .upload(storagePath, blob, {
            cacheControl: "3600",
            upsert: true,
            contentType: "image/webp",
          });
        if (!uploadErr) {
          const { data: pub } = supabase.storage
            .from("board-assets")
            .getPublicUrl(storagePath);
          if (pub?.publicUrl) finalUrl = pub.publicUrl;
        }
      }

      setAvatarUrl(finalUrl);
      setCropFile(null);
      setCropSrc("");
    } catch {
      setErrorMsg("Failed to process avatar image. Please try another photo.");
    } finally {
      setApplyingCrop(false);
    }
  }

  async function handleSaveAll() {
    setSaving(true);
    setErrorMsg(null);
    setSavedNotice(false);

    const cleanName = fullName.trim() || profile.full_name || "Memo User";
    const cleanRole = roleTitle.trim();

    // Always persist local preferences first
    saveUserPreferences(prefs);
    onPreferencesUpdated?.(prefs);

    try {
      const { data, error } = await supabase
        .from("profiles")
        .update({
          full_name: cleanName,
          role_title: cleanRole,
          avatar_color: avatarColor,
          avatar_url: avatarUrl,
          updated_at: new Date().toISOString(),
        })
        .eq("id", profile.id)
        .select("*")
        .single();

      if (error) {
        setErrorMsg(error.message || "Could not update profile.");
        setSaving(false);
        return;
      }

      if (data) {
        onProfileUpdated(data as Profile);
      } else {
        onProfileUpdated({
          ...profile,
          full_name: cleanName,
          role_title: cleanRole,
          avatar_color: avatarColor,
          avatar_url: avatarUrl,
        });
      }

      setSavedNotice(true);
      window.setTimeout(() => {
        onClose();
      }, 450);
    } catch {
      setErrorMsg("Network error while saving profile.");
    } finally {
      setSaving(false);
    }
  }

  const displayInitial = (fullName.trim() || profile.email || "U")
    .charAt(0)
    .toUpperCase();

  return (
    <div
      className="fixed inset-0 z-[105] bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 8 }}
        transition={{ duration: 0.16, ease: "easeOut" }}
        className="w-full max-w-[500px] max-h-[92vh] rounded-2xl bg-white border border-[#e5e5e2] shadow-2xl overflow-hidden flex flex-col text-[#1c1c1e]"
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[#ecece9] flex items-center justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-semibold text-[#1c1c1e]">
              Account & Preferences
            </h2>
            <p className="text-[11.5px] text-[#6d7078] truncate">
              {profile.email}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="w-8 h-8 rounded-lg hover:bg-[#f2f2f3] flex items-center justify-center text-[#555861] cursor-pointer"
            aria-label="Close settings"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Segmented tabs */}
        <div className="px-5 pt-3 flex items-center gap-1 border-b border-[#ecece9]">
          <button
            type="button"
            onClick={() => setActiveTab("profile")}
            className={`px-3 py-2 text-[12.5px] font-medium border-b-2 transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === "profile"
                ? "border-[#3859ff] text-[#1c1c1e]"
                : "border-transparent text-[#6d7078] hover:text-[#1c1c1e]"
            }`}
          >
            <User className="w-3.5 h-3.5" />
            <span>Profile</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("preferences")}
            className={`px-3 py-2 text-[12.5px] font-medium border-b-2 transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === "preferences"
                ? "border-[#3859ff] text-[#1c1c1e]"
                : "border-transparent text-[#6d7078] hover:text-[#1c1c1e]"
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Canvas Preferences</span>
          </button>
        </div>

        {/* Hidden Avatar Input */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0] ?? null;
            e.target.value = "";
            handleSelectAvatarFile(f);
          }}
        />

        {/* Body */}
        <div className="p-5 overflow-y-auto flex-1 space-y-5">
          {errorMsg && (
            <div className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-[12px] text-rose-700">
              {errorMsg}
            </div>
          )}

          {activeTab === "profile" ? (
            <>
              {/* Inline 1:1 Circular Avatar Cropper OR Avatar Preview */}
              {cropFile ? (
                <div className="rounded-xl border border-[#e5e5e2] bg-[#f8f8f6] p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] font-semibold text-[#1c1c1e]">
                      Crop profile photo (1:1)
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setCropFile(null);
                        setCropSrc("");
                      }}
                      className="text-[11.5px] text-[#6d7078] hover:text-[#1c1c1e] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>

                  <div className="flex justify-center">
                    <div
                      onPointerDown={(e) => {
                        if (naturalSize.w === 0) return;
                        e.preventDefault();
                        dragRef.current = {
                          pointerId: e.pointerId,
                          startX: e.clientX,
                          startY: e.clientY,
                          origX: cropOffset.x,
                          origY: cropOffset.y,
                        };
                        setIsDraggingCrop(true);
                        (e.currentTarget as HTMLElement).setPointerCapture(
                          e.pointerId
                        );
                      }}
                      onPointerMove={(e) => {
                        if (!dragRef.current) return;
                        const dx = e.clientX - dragRef.current.startX;
                        const dy = e.clientY - dragRef.current.startY;
                        setCropOffset(
                          clampCropOffset(
                            dragRef.current.origX + dx,
                            dragRef.current.origY + dy
                          )
                        );
                      }}
                      onPointerUp={(e) => {
                        if (!dragRef.current) return;
                        dragRef.current = null;
                        setIsDraggingCrop(false);
                        try {
                          (e.currentTarget as HTMLElement).releasePointerCapture(
                            e.pointerId
                          );
                        } catch {
                          // ignore
                        }
                      }}
                      style={{ width: CROP_VIEWPORT, height: CROP_VIEWPORT }}
                      className={`relative rounded-full overflow-hidden bg-[#141418] border-2 border-[#3859ff] select-none touch-none ${
                        isDraggingCrop ? "cursor-grabbing" : "cursor-grab"
                      }`}
                    >
                      {cropSrc && (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          ref={cropImgRef}
                          src={cropSrc}
                          alt="Avatar crop preview"
                          draggable={false}
                          onLoad={(e) => {
                            const el = e.currentTarget;
                            setNaturalSize({
                              w: el.naturalWidth || 1,
                              h: el.naturalHeight || 1,
                            });
                            setCropZoom(1);
                            setCropOffset({ x: 0, y: 0 });
                          }}
                          style={{
                            width: renderedW || "100%",
                            height: renderedH || "100%",
                            maxWidth: "none",
                            position: "absolute",
                            left: "50%",
                            top: "50%",
                            transform: `translate(calc(-50% + ${cropOffset.x}px), calc(-50% + ${cropOffset.y}px))`,
                          }}
                          className="pointer-events-none select-none"
                        />
                      )}
                    </div>
                  </div>

                  {/* Zoom controls */}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const nz = Math.max(1, Number((cropZoom - 0.15).toFixed(2)));
                        setCropZoom(nz);
                        setCropOffset((p) => clampCropOffset(p.x, p.y, nz));
                      }}
                      className="w-7 h-7 rounded-lg border border-[#e0e0dc] bg-white hover:bg-[#f2f2f0] flex items-center justify-center text-[#555861] cursor-pointer"
                    >
                      <ZoomOut className="w-3.5 h-3.5" />
                    </button>
                    <input
                      type="range"
                      min={1}
                      max={3}
                      step={0.02}
                      value={cropZoom}
                      onChange={(e) => {
                        const nz = parseFloat(e.target.value);
                        setCropZoom(nz);
                        setCropOffset((p) => clampCropOffset(p.x, p.y, nz));
                      }}
                      className="flex-1 accent-[#3859ff] cursor-pointer"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const nz = Math.min(3, Number((cropZoom + 0.15).toFixed(2)));
                        setCropZoom(nz);
                        setCropOffset((p) => clampCropOffset(p.x, p.y, nz));
                      }}
                      className="w-7 h-7 rounded-lg border border-[#e0e0dc] bg-white hover:bg-[#f2f2f0] flex items-center justify-center text-[#555861] cursor-pointer"
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCropZoom(1);
                        setCropOffset({ x: 0, y: 0 });
                      }}
                      className="h-7 px-2 rounded-lg border border-[#e0e0dc] bg-white hover:bg-[#f2f2f0] text-[11px] font-medium text-[#555861] flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Reset
                    </button>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={applyingCrop || naturalSize.w === 0}
                      onClick={() => void handleConfirmAvatarCrop()}
                      className="h-8 px-3.5 rounded-lg bg-[#3859ff] hover:bg-[#2a47e5] disabled:opacity-50 text-white text-[12px] font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      {applyingCrop ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Check className="w-3.5 h-3.5" />
                      )}
                      <span>Use cropped photo</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-4">
                  <div className="relative shrink-0">
                    {avatarUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={avatarUrl}
                        alt={fullName || "Avatar"}
                        referrerPolicy="no-referrer"
                        className="w-16 h-16 rounded-full object-cover border-2"
                        style={{ borderColor: avatarColor }}
                      />
                    ) : (
                      <div
                        style={{ backgroundColor: avatarColor }}
                        className="w-16 h-16 rounded-full flex items-center justify-center text-white text-xl font-bold"
                      >
                        {displayInitial}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-white border border-[#dcdcd8] shadow-xs hover:bg-[#f4f4f1] flex items-center justify-center text-[#1c1c1e] cursor-pointer"
                      title="Upload & crop profile photo"
                    >
                      <Camera className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex-1 min-w-0 space-y-1.5">
                    <p className="text-[13px] font-semibold text-[#1c1c1e]">
                      Profile photo
                    </p>
                    <p className="text-[11.5px] text-[#6d7078]">
                      Shown to teammates online on boards and live cursors.
                    </p>
                    <div className="flex items-center gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="h-7 px-2.5 rounded-lg border border-[#dcdcd8] hover:bg-[#f4f4f1] text-[11.5px] font-medium text-[#1c1c1e] cursor-pointer"
                      >
                        Upload photo
                      </button>
                      {avatarUrl && (
                        <button
                          type="button"
                          onClick={() => setAvatarUrl(null)}
                          className="h-7 px-2.5 rounded-lg hover:bg-rose-50 text-[11.5px] font-medium text-rose-600 flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Display Name */}
              <div className="space-y-1.5">
                <label className="text-[12px] font-semibold text-[#1c1c1e]">
                  Display name
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  maxLength={60}
                  placeholder="Your name"
                  className="w-full h-9 px-3 rounded-lg border border-[#dcdcd8] bg-white text-[13px] text-[#1c1c1e] focus:outline-none focus:border-[#3859ff]"
                />
              </div>

              {/* Role / Title */}
              <div className="space-y-1.5">
                <label className="text-[12px] font-semibold text-[#1c1c1e]">
                  Role or title
                </label>
                <input
                  type="text"
                  value={roleTitle}
                  onChange={(e) => setRoleTitle(e.target.value)}
                  maxLength={60}
                  placeholder="e.g. Product Designer, Engineer"
                  className="w-full h-9 px-3 rounded-lg border border-[#dcdcd8] bg-white text-[13px] text-[#1c1c1e] focus:outline-none focus:border-[#3859ff]"
                />
              </div>

              {/* Cursor & Accent Color */}
              <div className="space-y-2">
                <label className="text-[12px] font-semibold text-[#1c1c1e]">
                  Multiplayer cursor & avatar ring color
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  {ACCENT_COLORS.map((hex) => {
                    const active = avatarColor.toLowerCase() === hex.toLowerCase();
                    return (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setAvatarColor(hex)}
                        style={{ backgroundColor: hex }}
                        className={`w-7 h-7 rounded-full flex items-center justify-center transition cursor-pointer ${
                          active ? "ring-2 ring-offset-2 ring-[#3859ff]" : "hover:scale-105"
                        }`}
                        title={hex}
                      >
                        {active && <Check className="w-3.5 h-3.5 text-white" />}
                      </button>
                    );
                  })}
                  <label
                    className="h-7 px-2.5 rounded-full border border-[#dcdcd8] hover:bg-[#f4f4f1] text-[11.5px] font-medium text-[#555861] flex items-center gap-1.5 cursor-pointer"
                    title="Pick custom hex color"
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-black/15"
                      style={{ backgroundColor: avatarColor }}
                    />
                    <span>Custom</span>
                    <input
                      type="color"
                      value={avatarColor}
                      onChange={(e) => setAvatarColor(e.target.value)}
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>
            </>
          ) : (
            <>
              {/* Default Canvas Theme */}
              <div className="space-y-2">
                <div className="flex items-center gap-1.5">
                  <Palette className="w-3.5 h-3.5 text-[#555861]" />
                  <label className="text-[12px] font-semibold text-[#1c1c1e]">
                    Default canvas theme for new boards
                  </label>
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {BOARD_THEME_LIST.map((th) => {
                    const active = prefs.defaultTheme === th.id;
                    return (
                      <button
                        key={th.id}
                        type="button"
                        onClick={() =>
                          setPrefs((p) => ({ ...p, defaultTheme: th.id }))
                        }
                        className={`p-1.5 rounded-xl border text-center transition cursor-pointer ${
                          active
                            ? "border-[#3859ff] bg-[#eef2ff]/60"
                            : "border-[#e5e5e2] hover:bg-[#f8f8f6]"
                        }`}
                      >
                        <div
                          style={{
                            backgroundColor: th.swatchBg,
                            borderColor: th.swatchBorder,
                          }}
                          className="h-7 rounded-lg border mb-1 flex items-center justify-center"
                        >
                          {active && (
                            <Check
                              className={`w-3.5 h-3.5 ${
                                th.isDark ? "text-white" : "text-[#3859ff]"
                              }`}
                            />
                          )}
                        </div>
                        <span className="text-[10.5px] font-medium text-[#3b3e47] block truncate">
                          {th.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Default Grid Style */}
              <div className="space-y-2">
                <div className="flex items-center gap-1.5">
                  <Grid3x3 className="w-3.5 h-3.5 text-[#555861]" />
                  <label className="text-[12px] font-semibold text-[#1c1c1e]">
                    Default grid pattern
                  </label>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { key: "dots", label: "Dot Grid" },
                      { key: "lines", label: "Line Grid" },
                      { key: "none", label: "Clean Canvas" },
                    ] as Array<{ key: GridPatternPreference; label: string }>
                  ).map((opt) => {
                    const active = prefs.defaultGrid === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() =>
                          setPrefs((p) => ({ ...p, defaultGrid: opt.key }))
                        }
                        className={`h-9 rounded-lg border text-[12px] font-medium transition cursor-pointer ${
                          active
                            ? "border-[#3859ff] bg-[#eef2ff] text-[#2948eb]"
                            : "border-[#e5e5e2] text-[#3b3e47] hover:bg-[#f8f8f6]"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Mouse vs Trackpad Navigation */}
              <div className="space-y-2">
                <div className="flex items-center gap-1.5">
                  <MousePointer2 className="w-3.5 h-3.5 text-[#555861]" />
                  <label className="text-[12px] font-semibold text-[#1c1c1e]">
                    Scroll wheel navigation
                  </label>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {(
                    [
                      {
                        key: "trackpad",
                        title: "Trackpad (Default)",
                        desc: "Scroll to pan canvas, pinch or Ctrl+scroll to zoom",
                      },
                      {
                        key: "mouse",
                        title: "Mouse Wheel",
                        desc: "Scroll wheel zooms directly, drag with Hand/Space to pan",
                      },
                    ] as Array<{
                      key: ScrollWheelMode;
                      title: string;
                      desc: string;
                    }>
                  ).map((opt) => {
                    const active = prefs.scrollWheelMode === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() =>
                          setPrefs((p) => ({ ...p, scrollWheelMode: opt.key }))
                        }
                        className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                          active
                            ? "border-[#3859ff] bg-[#eef2ff]/60"
                            : "border-[#e5e5e2] hover:bg-[#f8f8f6]"
                        }`}
                      >
                        <p className="text-[12.5px] font-semibold text-[#1c1c1e]">
                          {opt.title}
                        </p>
                        <p className="text-[11px] text-[#6d7078] mt-0.5 leading-snug">
                          {opt.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-[#ecece9] bg-[#fbfaf7] flex items-center justify-between gap-2">
          <span className="text-[11.5px] text-emerald-700 font-medium">
            {savedNotice ? "Saved successfully" : ""}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="h-9 px-3.5 rounded-lg border border-[#dcdcd8] bg-white hover:bg-[#f4f4f1] text-[12.5px] font-medium text-[#3b3e47] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={saving || Boolean(cropFile)}
              onClick={() => void handleSaveAll()}
              className="h-9 px-4 rounded-lg bg-[#3859ff] hover:bg-[#2a47e5] disabled:opacity-50 text-white text-[12.5px] font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              {saving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Check className="w-3.5 h-3.5" />
              )}
              <span>Save changes</span>
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
