"use client";
import dynamic from "next/dynamic";
import type { CityRenderSnapshot } from "@/lib/engine/types";
export type Props = {
  snap: CityRenderSnapshot;
  camera: string;
  hero?: boolean;
};
export const World = dynamic<Props>(() => import("./CityCanvas3D"), {
  ssr: false,
  loading: () => <div className="loading">Building Malwa-Nagar…</div>,
});
