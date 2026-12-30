import type { Area, City, Point, Tags, Way } from "./geo";
import type { WardId } from "../engine/types";
import { wardForPoint } from "./wards";

export type InfrastructureType =
  | "bridges"
  | "pipelines"
  | "roads"
  | "universities"
  | "hospitals"
  | "industrial"
  | "water_supply"
  | "drainage"
  | "railway"
  | "public_transport"
  | "parks"
  | "proposed";

export type InfrastructureStatus = "existing" | "under_construction" | "proposed";

export type InfrastructureItem = {
  id: string;
  type: InfrastructureType;
  name?: string;
  geometry: Point[] | Area;
  status: InfrastructureStatus;
  ward: WardId;
  tags: Tags;
  metadata?: Record<string, any>;
};

export type InfrastructureLayer = {
  type: InfrastructureType;
  items: InfrastructureItem[];
  visible: boolean;
  highlighted: boolean;
  color: string;
  animationType: "pulse" | "flow" | "glow" | "highlight";
};

export type InfrastructureSelection = {
  selectedTypes: Set<InfrastructureType>;
  highlightedItems: Set<string>;
  animationEnabled: boolean;
};

/**
 * Extract infrastructure items from city data based on OSM tags
 */
export function extractInfrastructure(city: City): Map<InfrastructureType, InfrastructureItem[]> {
  const infrastructure = new Map<InfrastructureType, InfrastructureItem[]>();
  
  // Initialize all categories
  const types: InfrastructureType[] = [
    "bridges", "pipelines", "roads", "universities", "hospitals",
    "industrial", "water_supply", "drainage", "railway",
    "public_transport", "parks", "proposed"
  ];
  
  types.forEach(type => infrastructure.set(type, []));

  let itemId = 0;

  // Extract from areas (buildings)
  for (const area of city.areas) {
    if (!area.rings[0]) continue;
    const centroid = area.rings[0][0];
    const ward = wardForPoint(centroid[0], centroid[1]);

    // Universities and colleges
    if (area.name && (
      /university|college|institute|IIT|SGSITS/i.test(area.name) ||
      area.name.includes("SGSITS")
    )) {
      infrastructure.get("universities")!.push({
        id: `university-${itemId++}`,
        type: "universities",
        name: area.name,
        geometry: area,
        status: "existing",
        ward,
        tags: {},
        metadata: { height: area.height }
      });
    }

    // Hospitals and healthcare
    if (area.name && /hospital|clinic|medical|health|dispensary/i.test(area.name)) {
      infrastructure.get("hospitals")!.push({
        id: `hospital-${itemId++}`,
        type: "hospitals",
        name: area.name,
        geometry: area,
        status: "existing",
        ward,
        tags: {},
        metadata: { height: area.height }
      });
    }

    // Industrial facilities
    if (area.name && (
      /industry|industrial|factory|plant|manufacturing|tata/i.test(area.name) ||
      area.source === "recorded"
    )) {
      infrastructure.get("industrial")!.push({
        id: `industrial-${itemId++}`,
        type: "industrial",
        name: area.name,
        geometry: area,
        status: "existing",
        ward,
        tags: {},
        metadata: { height: area.height }
      });
    }

    // Parks
    if (area.name && /park|garden|maidan/i.test(area.name)) {
      infrastructure.get("parks")!.push({
        id: `park-${itemId++}`,
        type: "parks",
        name: area.name,
        geometry: area,
        status: "existing",
        ward,
        tags: {}
      });
    }
  }

  // Extract from ways (roads, bridges, etc.)
  for (const way of city.ways) {
    const { t, path } = way;
    if (!path[0]) continue;
    const centroid = path[Math.floor(path.length / 2)];
    const ward = wardForPoint(centroid[0], centroid[1]);

    // Bridges and flyovers
    if (t.bridge && t.bridge !== "no" || t.man_made === "bridge" || 
        (t.name && /bridge|flyover|ROB/i.test(t.name))) {
      infrastructure.get("bridges")!.push({
        id: `bridge-${itemId++}`,
        type: "bridges",
        name: t.name,
        geometry: path,
        status: "existing",
        ward,
        tags: t,
        metadata: { 
          highway: t.highway,
          lanes: t.lanes,
          level: t.layer || (t.bridge ? "1" : "0")
        }
      });
    }

    // Roads
    if (t.highway && !["footway", "path", "steps"].includes(t.highway)) {
      infrastructure.get("roads")!.push({
        id: `road-${itemId++}`,
        type: "roads",
        name: t.name,
        geometry: path,
        status: "existing",
        ward,
        tags: t,
        metadata: {
          highway: t.highway,
          lanes: t.lanes,
          maxspeed: t.maxspeed
        }
      });
    }

    // Railway
    if (t.railway) {
      infrastructure.get("railway")!.push({
        id: `railway-${itemId++}`,
        type: "railway",
        name: t.name,
        geometry: path,
        status: "existing",
        ward,
        tags: t,
        metadata: { railway: t.railway }
      });
    }

    // Public transport (bus stops, etc.)
    if (t.highway === "bus_stop" || t.amenity === "bus_station") {
      infrastructure.get("public_transport")!.push({
        id: `transport-${itemId++}`,
        type: "public_transport",
        name: t.name,
        geometry: path,
        status: "existing",
        ward,
        tags: t
      });
    }
  }

  // Add synthetic underground pipeline network
  // These are demonstration routes that can be replaced with real data
  const pipelineRoutes = generateSyntheticPipelines(city);
  infrastructure.set("pipelines", pipelineRoutes);

  return infrastructure;
}

/**
 * Generate synthetic pipeline routes for demonstration
 * These follow major roads underground
 */
function generateSyntheticPipelines(city: City): InfrastructureItem[] {
  const pipelines: InfrastructureItem[] = [];
  let pipelineId = 0;

  // Main arterial pipeline routes (following major roads)
  const majorRoads = city.ways.filter(w => 
    w.t.highway && ["primary", "secondary", "trunk"].includes(w.t.highway)
  );

  for (const road of majorRoads.slice(0, 15)) { // Limit to major routes
    if (!road.path[0]) continue;
    const centroid = road.path[Math.floor(road.path.length / 2)];
    const ward = wardForPoint(centroid[0], centroid[1]);

    pipelines.push({
      id: `pipeline-${pipelineId++}`,
      type: "pipelines",
      name: road.t.name ? `Pipeline - ${road.t.name}` : `Pipeline ${pipelineId}`,
      geometry: road.path,
      status: "existing",
      ward,
      tags: { type: "water_main" },
      metadata: {
        depth: -5, // 5 meters underground
        diameter: 600, // mm
        material: "DI" // Ductile Iron
      }
    });
  }

  return pipelines;
}

/**
 * Get infrastructure layers configuration
 */
export function getInfrastructureLayers(): Record<InfrastructureType, Omit<InfrastructureLayer, "items">> {
  return {
    bridges: {
      type: "bridges",
      visible: false,
      highlighted: false,
      color: "#e09b21",
      animationType: "pulse"
    },
    pipelines: {
      type: "pipelines",
      visible: false,
      highlighted: false,
      color: "#2b87a8",
      animationType: "flow"
    },
    roads: {
      type: "roads",
      visible: false,
      highlighted: false,
      color: "#4a4e52",
      animationType: "flow"
    },
    universities: {
      type: "universities",
      visible: false,
      highlighted: false,
      color: "#5b6ea8",
      animationType: "glow"
    },
    hospitals: {
      type: "hospitals",
      visible: false,
      highlighted: false,
      color: "#d93829",
      animationType: "pulse"
    },
    industrial: {
      type: "industrial",
      visible: false,
      highlighted: false,
      color: "#586e75",
      animationType: "glow"
    },
    water_supply: {
      type: "water_supply",
      visible: false,
      highlighted: false,
      color: "#168474",
      animationType: "pulse"
    },
    drainage: {
      type: "drainage",
      visible: false,
      highlighted: false,
      color: "#7a5d3f",
      animationType: "flow"
    },
    railway: {
      type: "railway",
      visible: false,
      highlighted: false,
      color: "#2d383c",
      animationType: "flow"
    },
    public_transport: {
      type: "public_transport",
      visible: false,
      highlighted: false,
      color: "#235963",
      animationType: "pulse"
    },
    parks: {
      type: "parks",
      visible: false,
      highlighted: false,
      color: "#29a860",
      animationType: "glow"
    },
    proposed: {
      type: "proposed",
      visible: false,
      highlighted: false,
      color: "#5842bd",
      animationType: "pulse"
    }
  };
}

/**
 * Filter infrastructure by ward
 */
export function filterByWard(
  items: InfrastructureItem[],
  ward: WardId | null
): InfrastructureItem[] {
  if (!ward) return items;
  return items.filter(item => item.ward === ward);
}

/**
 * Get infrastructure statistics
 */
export function getInfrastructureStats(
  infrastructure: Map<InfrastructureType, InfrastructureItem[]>
): Record<InfrastructureType, number> {
  const stats: Partial<Record<InfrastructureType, number>> = {};
  
  infrastructure.forEach((items, type) => {
    stats[type] = items.length;
  });
  
  return stats as Record<InfrastructureType, number>;
}
