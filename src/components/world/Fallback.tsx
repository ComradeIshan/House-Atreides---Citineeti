import { useEffect, useRef } from "react";
import type { Props } from "./World";
import { centers, names, paths, river, color, rain } from "./plan";
export default function Fallback({ snap: s, camera, hero }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!.getContext("2d")!;
    c.resetTransform();
    c.clearRect(0, 0, 900, 700);
    const [x, z] = centers[+camera[1] - 1] || [
        camera === "Site A" ? 250 : camera === "Site B" ? 610 : 390,
        360,
      ],
      k = camera === "City" ? 1.25 : 2;
    c.translate(450, 350);
    c.scale(k, k);
    c.translate(-x, -z);
    c.fillStyle = "#ddd5b8";
    c.fillRect(90, 110, 600, 500);
    c.fillStyle = "#75b2be";
    for (let i = 90; i < 690; i++) c.fillRect(i, river(i) - 30, 1, 60);
    for (const [id, ps] of Object.entries(paths)) {
      if (!s.edges.some((e) => e.id === id)) continue;
      c.beginPath();
      ps.forEach(([x, z]) => c.lineTo(x, z));
      c.strokeStyle = id === "e_w3_w2" ? "#238456" : "#887d70";
      c.lineWidth = 9;
      c.stroke();
    }
    centers.forEach(([x, z], i) => {
      for (let j = 0; j < 24; j++) {
        const u = x - 48 + (j % 6) * 16,
          v = z - 37 + Math.floor(j / 6) * 17;
        c.fillStyle = "#97826e";
        c.fillRect(u, v, 13, 15);
        c.fillStyle = color(s.wards[i].choroplethIntensity);
        c.fillRect(u, v - 3, 13, 13);
      }
      if (i === 4 && rain(s)) {
        c.fillStyle = "#37afe695";
        c.fillRect(120, 120, 260, 90);
      }
      c.fillStyle = "#fff";
      c.fillRect(x - 55, z - 20, 110, 22);
      c.fillStyle = "#17352b";
      c.font = "bold 12px sans-serif";
      c.fillText("W" + (i + 1) + " " + names[i], x - 50, z - 5);
    });
    if (s.bridges.siteB === "clash_rejected") {
      c.fillStyle = "#d73535aa";
      c.fillRect(595, 360, 65, 100);
    }
  }, [s, camera]);
  return (
    <canvas
      width={900}
      height={700}
      ref={ref}
      aria-label="City plan"
      className="scene fallback"
    />
  );
}
