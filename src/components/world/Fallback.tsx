import { useEffect, useRef } from "react";
import type { Props } from "./World";
import { centers, paths, color, rain } from "./plan";
import { THEME_META } from "./themes";
export default function Fallback({ snap: s, camera, theme = "city", expanded = false }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const meta = THEME_META[theme];
  useEffect(() => {
    const c = ref.current!.getContext("2d")!;
    c.resetTransform();
    c.clearRect(0, 0, 900, 700);
    const [x, z] =
      meta.cameraTargets[camera] ||
      centers[+camera[1] - 1] || [390, 360];
    const k = camera === "City" ? (expanded ? 0.64 : 1.25) : 2;
    c.translate(450, 350);
    c.scale(k, k);
    c.translate(-x, -z);
    c.fillStyle = meta.palette.land;
    if (expanded) c.fillRect(-210, -140, 1200, 1000);
    else c.fillRect(90, 110, 600, 500);
    const xStart = expanded ? -210 : 90;
    const xEnd = expanded ? 990 : 690;
    c.fillStyle = meta.palette.waterStroke;
    if (theme === "coastal") {
      // ~33% open ocean on west + estuary
      c.fillRect(xStart, expanded ? -140 : 110, expanded ? 320 : 85, expanded ? 1000 : 500);
    } else if (theme === "beach") {
      // Sweeping SW ocean corner + golden beach curve
      c.fillRect(xStart, expanded ? -140 : 110, expanded ? 225 : 40, expanded ? 1000 : 500);
      c.fillStyle = "#f5dfb0";
      c.fillRect(expanded ? 15 : 120, expanded ? -140 : 110, expanded ? 85 : 32, expanded ? 1000 : 500);
      c.fillStyle = meta.palette.waterStroke;
    }
    for (let i = xStart; i < xEnd; i += 2) {
      const hw = meta.waterHalfWidth(i);
      c.fillRect(i, meta.waterZ(i) - hw, 2, hw * 2);
    }
    for (const [id, ps] of Object.entries(paths)) {
      if (!s.edges.some((e) => e.id === id)) continue;
      c.beginPath();
      ps.forEach(([px, pz]) => c.lineTo(px, pz));
      c.strokeStyle = id === "e_w3_w2" ? "#238456" : meta.palette.road;
      c.lineWidth = 9;
      c.stroke();
    }
    centers.forEach(([cx, cz], i) => {
      for (let j = 0; j < 24; j++) {
        const u = cx - 48 + (j % 6) * 16;
        const v = cz - 37 + Math.floor(j / 6) * 17;
        c.fillStyle = "#97826e";
        c.fillRect(u, v, 13, 15);
        c.fillStyle = color(s.wards[i].choroplethIntensity);
        c.fillRect(u, v - 3, 13, 13);
      }
      if (i === 4 && rain(s)) {
        c.fillStyle = meta.palette.flood + "95";
        c.fillRect(120, 120, 260, 90);
      }
      c.fillStyle = "#fff";
      c.fillRect(cx - 58, cz - 20, 116, 22);
      c.fillStyle = "#17352b";
      c.font = "bold 11px sans-serif";
      c.fillText("W" + (i + 1) + " " + meta.wardNames[i], cx - 53, cz - 5);
    });
    if (s.bridges.siteB === "clash_rejected") {
      c.fillStyle = "#d73535aa";
      c.fillRect(595, 360, 65, 100);
    }
  }, [s, camera, meta, expanded]);
  return (
    <canvas
      width={900}
      height={700}
      ref={ref}
      aria-label={`${meta.name} plan`}
      className="scene fallback"
    />
  );
}
