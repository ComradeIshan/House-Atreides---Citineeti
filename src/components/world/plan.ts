import type { CityRenderSnapshot } from "@/lib/engine/types";
export type Pt = [number, number];
export const names = [
  "Old Bazaar",
  "Industrial Belt",
  "Agri Mandi",
  "University",
  "Riverside",
  "Peri-Urban",
];
export const centers: Pt[] = [
  [340, 390],
  [230, 260],
  [240, 520],
  [510, 460],
  [250, 165],
  [560, 260],
];
export const paths: Record<string, Pt[]> = {
  e_w3_w1: [
    [240, 520],
    [324, 520],
    [360, 485],
    [360, 365],
    [340, 342],
  ],
  e_w2_w1: [
    [230, 260],
    [280, 260],
    [340, 320],
    [340, 342],
  ],
  e_w1_w4: [
    [340, 342],
    [480, 342],
    [480, 460],
    [510, 460],
  ],
  e_w3_w4: [
    [240, 520],
    [480, 520],
    [480, 460],
    [510, 460],
  ],
  e_w2_w5: [
    [230, 260],
    [230, 201],
    [250, 165],
  ],
  e_w5_w1: [
    [250, 165],
    [340, 165],
    [340, 342],
  ],
  e_w4_w6: [
    [510, 460],
    [577, 460],
    [577, 260],
    [560, 260],
  ],
  e_w5_w6: [
    [250, 165],
    [490, 165],
    [560, 235],
    [560, 260],
  ],
  e_w3_w2: [
    [240, 520],
    [240, 470],
    [255.2, 417],
    [250, 390],
    [255.2, 363],
    [255, 285],
    [230, 260],
  ],
};
export function river(x: number) {
  return 388 + 26 * Math.sin((x - 250) / 69);
}
export const color = (x: number) =>
  x < 0.41 ? "#218360" : x < 0.69 ? "#d28c34" : "#c64a38";
export const rain = (s: CityRenderSnapshot) =>
  s.wards[4].floodWaterHeightM > 0.25;
