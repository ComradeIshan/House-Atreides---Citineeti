import { cityMeta } from "./city";
import { coastalMeta } from "./coastal";
import type { ThemeConfig, ThemeId, ThemeMeta } from "./types";

export type { ThemeId, ThemeMeta, ThemeConfig, ThemeBuildResult } from "./types";

/** Lightweight metadata available immediately without loading 3D builders */
export const THEME_META: Record<ThemeId, ThemeMeta> = {
  city: cityMeta,
  coastal: coastalMeta,
  beach: cityMeta, // populated in Step 4
  mountain: cityMeta, // populated in Step 4
};

export const ENABLED_THEMES: ThemeId[] = ["city", "coastal"];

/** Lazy-load the full 3D theme builder chunk on demand */
export async function loadTheme(id: ThemeId): Promise<ThemeConfig> {
  switch (id) {
    case "coastal": {
      const m = await import("./coastal");
      return m.coastalTheme;
    }
    case "city":
    default: {
      const m = await import("./city");
      return m.cityTheme;
    }
  }
}
