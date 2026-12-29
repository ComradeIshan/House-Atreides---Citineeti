export type Point = [number, number];
export type Tags = Record<string, string>;
type Feature = {
  id: string;
  properties: Tags;
  geometry:
    | { type: "Polygon"; coordinates: Point[][] }
    | { type: "MultiPolygon"; coordinates: Point[][][] }
    | { type: "LineString"; coordinates: Point[] };
};
export type Way = { id: string; t: Tags; path: Point[] };
export type Area = {
  rings: Point[][];
  name?: string;
  height: number;
  source: "recorded" | "levels" | "default" | "water" | "platform";
};

// Local WGS84 tangent scale at 22.715 N, east and south in metres.
export function project([lon, lat]: Point): Point {
  return [(lon - 75.854) * 102740, (22.715 - lat) * 110740];
}
export function distance(a: Point, b: Point) {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}
export function mass(t: Tags): Pick<Area, "height" | "source"> {
  if (!t.building)
    return { height: 0, source: t.natural === "water" ? "water" : "platform" };
  const h = parseFloat(t.height),
    floors = Number(t["building:levels"]);
  if (h > 0) return { height: h, source: "recorded" };
  if (floors > 0) return { height: floors * 3, source: "levels" };
  return { height: 6, source: "default" };
}
export function ingest(data: {
  features: Feature[];
  timestamp: string;
  generator: string;
  copyright: string;
}) {
  const ways: Way[] = [],
    areas: Area[] = [];
  const bounds = [Infinity, Infinity, -Infinity, -Infinity];
  function convert(p: Point): Point {
    for (let i = 0; i < 2; i++) {
      bounds[i] = Math.min(bounds[i], p[i]);
      bounds[i + 2] = Math.max(bounds[i + 2], p[i]);
    }
    return project(p).map((n) => Math.round(n * 1000) / 1000) as Point;
  }
  for (const { geometry: g, properties: t, id } of data.features) {
    if (g.type === "LineString")
      ways.push({ id, t, path: g.coordinates.map(convert) });
    else
      for (const poly of g.type === "Polygon"
        ? [g.coordinates]
        : g.coordinates) {
        areas.push({
          name: t.name,
          rings: poly.map((r) => r.map(convert)),
          ...mass(t),
        });
      }
  }
  return {
    areas,
    ways,
    bounds,
    timestamp: data.timestamp,
    generator: data.generator,
    copyright: data.copyright,
  };
}
export type City = ReturnType<typeof ingest>;
