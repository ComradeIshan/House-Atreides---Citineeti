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
  loading: () => (
    <div
      className="loading"
      style={{
        backgroundColor: "#efece6",
        backgroundImage:
          "linear-gradient(30deg, rgba(30,77,59,0.045) 12%, transparent 12.5%, transparent 87%, rgba(30,77,59,0.045) 87.5%, rgba(30,77,59,0.045)), linear-gradient(150deg, rgba(30,77,59,0.045) 12%, transparent 12.5%, transparent 87%, rgba(30,77,59,0.045) 87.5%, rgba(30,77,59,0.045))",
        backgroundSize: "48px 84px",
      }}
    >
      <span
        style={{
          padding: "8px 16px",
          borderRadius: 999,
          background: "rgba(255,255,255,0.88)",
          border: "1px solid #e2ddd3",
          fontFamily: 'Georgia, "Times New Roman", serif',
          fontSize: 14,
          color: "#1e4d3b",
        }}
      >
        Building Malwa-Nagar…
      </span>
    </div>
  ),
});
