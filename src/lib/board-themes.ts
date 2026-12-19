import type { BoardThemeKey } from "@/types/memo";

export interface BoardThemeSpec {
  id: BoardThemeKey;
  label: string;
  canvasBg: string;
  gridMinor: string;
  gridMajor: string;
  dotColor: string;
  defaultTextColor: string;
  defaultConnectorStroke: string;
  swatchBg: string;
  swatchBorder: string;
  isDark: boolean;
  rootClass: string;
}

export const BOARD_THEMES: Record<BoardThemeKey, BoardThemeSpec> = {
  light: {
    id: "light",
    label: "Light Studio",
    canvasBg: "#f2f2f2",
    gridMinor: "rgba(5, 0, 56, 0.05)",
    gridMajor: "rgba(5, 0, 56, 0.095)",
    dotColor: "rgba(5, 0, 56, 0.22)",
    defaultTextColor: "#1c1c1e",
    defaultConnectorStroke: "#475569",
    swatchBg: "#f2f2f2",
    swatchBorder: "#d4d4d8",
    isDark: false,
    rootClass: "",
  },
  dark: {
    id: "dark",
    label: "Midnight Dark",
    canvasBg: "#141519",
    gridMinor: "rgba(255, 255, 255, 0.045)",
    gridMajor: "rgba(255, 255, 255, 0.09)",
    dotColor: "rgba(255, 255, 255, 0.22)",
    defaultTextColor: "#f4f4f6",
    defaultConnectorStroke: "#94a3b8",
    swatchBg: "#141519",
    swatchBorder: "#32343e",
    isDark: true,
    rootClass: "memo-theme-dark",
  },
  blueprint: {
    id: "blueprint",
    label: "Blueprint",
    canvasBg: "#0d2342",
    gridMinor: "rgba(147, 197, 253, 0.12)",
    gridMajor: "rgba(147, 197, 253, 0.26)",
    dotColor: "rgba(191, 219, 254, 0.36)",
    defaultTextColor: "#eff6ff",
    defaultConnectorStroke: "#93c5fd",
    swatchBg: "#0d2342",
    swatchBorder: "#3b82f6",
    isDark: true,
    rootClass: "memo-theme-blueprint",
  },
  sepia: {
    id: "sepia",
    label: "Warm Paper",
    canvasBg: "#f6f1e7",
    gridMinor: "rgba(92, 72, 46, 0.07)",
    gridMajor: "rgba(92, 72, 46, 0.14)",
    dotColor: "rgba(92, 72, 46, 0.26)",
    defaultTextColor: "#2c241b",
    defaultConnectorStroke: "#6b5a45",
    swatchBg: "#f6f1e7",
    swatchBorder: "#d6c8b2",
    isDark: false,
    rootClass: "memo-theme-sepia",
  },
  contrast: {
    id: "contrast",
    label: "High Contrast",
    canvasBg: "#000000",
    gridMinor: "rgba(255, 255, 255, 0.10)",
    gridMajor: "rgba(255, 208, 47, 0.22)",
    dotColor: "rgba(255, 255, 255, 0.45)",
    defaultTextColor: "#ffffff",
    defaultConnectorStroke: "#ffd02f",
    swatchBg: "#000000",
    swatchBorder: "#ffd02f",
    isDark: true,
    rootClass: "memo-theme-contrast",
  },
};

export const BOARD_THEME_LIST: BoardThemeSpec[] = [
  BOARD_THEMES.light,
  BOARD_THEMES.dark,
  BOARD_THEMES.blueprint,
  BOARD_THEMES.sepia,
  BOARD_THEMES.contrast,
];

export function resolveBoardTheme(raw?: string | null): BoardThemeSpec {
  if (raw && raw in BOARD_THEMES) {
    return BOARD_THEMES[raw as BoardThemeKey];
  }
  return BOARD_THEMES.light;
}
