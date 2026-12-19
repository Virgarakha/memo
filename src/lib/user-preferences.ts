import type { BoardThemeKey } from "@/types/memo";

export type GridPatternPreference = "dots" | "lines" | "none";
export type ScrollWheelMode = "trackpad" | "mouse";

export interface MemoUserPreferences {
  defaultTheme: BoardThemeKey;
  defaultGrid: GridPatternPreference;
  scrollWheelMode: ScrollWheelMode;
}

const STORAGE_KEY = "memo:user-preferences:v1";

export const DEFAULT_USER_PREFERENCES: MemoUserPreferences = {
  defaultTheme: "light",
  defaultGrid: "dots",
  scrollWheelMode: "trackpad",
};

export function loadUserPreferences(): MemoUserPreferences {
  if (typeof window === "undefined") return DEFAULT_USER_PREFERENCES;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_USER_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<MemoUserPreferences>;
    const validThemes: BoardThemeKey[] = [
      "light",
      "dark",
      "blueprint",
      "sepia",
      "contrast",
    ];
    const validGrids: GridPatternPreference[] = ["dots", "lines", "none"];
    return {
      defaultTheme:
        parsed.defaultTheme && validThemes.includes(parsed.defaultTheme)
          ? parsed.defaultTheme
          : DEFAULT_USER_PREFERENCES.defaultTheme,
      defaultGrid:
        parsed.defaultGrid && validGrids.includes(parsed.defaultGrid)
          ? parsed.defaultGrid
          : DEFAULT_USER_PREFERENCES.defaultGrid,
      scrollWheelMode:
        parsed.scrollWheelMode === "mouse" ? "mouse" : "trackpad",
    };
  } catch {
    return DEFAULT_USER_PREFERENCES;
  }
}

export function saveUserPreferences(prefs: MemoUserPreferences): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    window.dispatchEvent(
      new CustomEvent("memo:preferences-updated", { detail: prefs })
    );
  } catch {
    // ignore storage quota errors
  }
}
