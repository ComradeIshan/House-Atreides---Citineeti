"use client";
import dynamic from "next/dynamic";
import type { CityRenderSnapshot } from "@/lib/engine/types";
import type { ThemeId } from "./themes/types";
export type Props = {
  snap: CityRenderSnapshot;
  camera: string;
  hero?: boolean;
  theme?: ThemeId;
  expanded?: boolean;
};
export const World = dynamic<Props>(() => import("./CityCanvas3D"), {
  ssr: false,
  loading: () => <div className="loading">Building Malwa-Nagar…</div>,
});
