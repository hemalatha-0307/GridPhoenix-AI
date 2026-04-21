export type GridNodeType =
  | "bess"
  | "powerPlant"
  | "substation"
  | "transformer"
  | "house"
  | "hospital"
  | "industry"
  | "controlRoom";

export type GridStatus = "stable" | "warning" | "critical";
export type RiskLevel = "Low" | "Medium" | "Elevated" | "High";
export type VoltageStability = "Excellent" | "Good" | "Watch" | "Volatile";
export type FaultHistory = "Minimal" | "Low" | "Moderate" | "Elevated";

export interface GridNodeMetrics {
  capacityKw: number;
  currentLoadKw: number;
  healthScore: number;
  faultHistory: FaultHistory;
  maintenanceDueDays: number;
  voltageStability: VoltageStability;
  riskLevel: RiskLevel;
  voltageKv: number;
  currentAmp: number;
  frequencyHz: number;
  surgeRisk: "Low" | "Moderate" | "Elevated";
}

export interface GridNode {
  id: string;
  name: string;
  type: GridNodeType;
  position: [number, number];
  tier: 1 | 2 | 3;
  zone: string;
  status: GridStatus;
  metrics: GridNodeMetrics;
  connectionIds: string[];
}

export interface GridEdge {
  id: string;
  sourceId: string;
  targetId: string;
  tier: 1 | 2 | 3;
  status: GridStatus;
  loadPct: number;
}

type BaseNode = Omit<GridNode, "connectionIds">;

const TIER_BY_TYPE: Record<GridNodeType, 1 | 2 | 3> = {
  bess: 1,
  powerPlant: 1,
  substation: 1,
  transformer: 2,
  hospital: 2,
  industry: 2,
  controlRoom: 2,
  house: 3
};

export const GRID_CENTER: [number, number] = [12.97255, 77.64375];

const CORRIDORS: Array<[[number, number], [number, number]]> = [
  [
    [12.9749, 77.6404],
    [12.9708, 77.6406]
  ],
  [
    [12.975, 77.6437],
    [12.9709, 77.644]
  ],
  [
    [12.9748, 77.6471],
    [12.9706, 77.6473]
  ],
  [
    [12.9746, 77.6412],
    [12.9707, 77.6466]
  ]
];

const baseNodes: BaseNode[] = [
  createNode("BESS-01", "South Feeder BESS", "bess", [12.9748, 77.6401], "Recovery Zone A", 0),
  createNode("PP-01", "Phoenix Gas Power Plant", "powerPlant", [12.9705, 77.6478], "Generation Edge", 1),
  createNode("SS-01", "Main Power Station", "substation", [12.9739, 77.6421], "Switching Yard", 2),
  createNode("SS-02", "North Community Substation", "substation", [12.9743, 77.6455], "Community North", 3),
  createNode("SS-03", "Industrial Spur Substation", "substation", [12.9717, 77.6459], "Industrial Spur", 4),
  createNode("TR-01", "Transformer TR-01", "transformer", [12.9745, 77.6408], "West Street", 5),
  createNode("TR-02", "Transformer TR-02", "transformer", [12.974, 77.6436], "Station Road", 6),
  createNode("TR-03", "Transformer TR-03", "transformer", [12.9737, 77.6461], "North Lane", 7),
  createNode("TR-04", "Transformer TR-04", "transformer", [12.9728, 77.6414], "Civic Street", 8),
  createNode("TR-05", "Transformer TR-05", "transformer", [12.9725, 77.6443], "Central Block", 9),
  createNode("TR-06", "Transformer TR-06", "transformer", [12.9722, 77.6468], "Hospital Link", 10),
  createNode("TR-07", "Transformer TR-07", "transformer", [12.9713, 77.6424], "Water Line", 11),
  createNode("TR-08", "Transformer TR-08", "transformer", [12.9712, 77.6452], "Industrial Link", 12),
  createNode("H-01", "Community Emergency Hospital", "hospital", [12.9721, 77.6462], "Hospital Link", 13),
  createNode("I-01", "Industrial Cluster Alpha", "industry", [12.9711, 77.6445], "Industrial Spur", 14),
  createNode("CR-01", "Local Grid Control Room", "controlRoom", [12.9735, 77.641], "Command Block", 15)
];

const houseNodes: BaseNode[] = CORRIDORS.flatMap((corridor, corridorIndex) =>
  Array.from({ length: 8 }, (_, index) => {
    const houseNumber = corridorIndex * 8 + index + 1;

    return createNode(
      `HS-${String(houseNumber).padStart(2, "0")}`,
      `Residential Load ${String(houseNumber).padStart(2, "0")}`,
      "house",
      sampleCorridorPoint(corridor, index, corridorIndex),
      `Street Sector ${corridorIndex + 1}`,
      30 + houseNumber
    );
  })
);

const allNodes = [...baseNodes, ...houseNodes];
const edges = createEdges(allNodes);

const connectionMap = edges.reduce<Map<string, string[]>>((accumulator, edge) => {
  const sourceConnections = accumulator.get(edge.sourceId) ?? [];
  sourceConnections.push(edge.targetId);
  accumulator.set(edge.sourceId, sourceConnections);

  const targetConnections = accumulator.get(edge.targetId) ?? [];
  targetConnections.push(edge.sourceId);
  accumulator.set(edge.targetId, targetConnections);

  return accumulator;
}, new Map<string, string[]>());

export const gridNodes: GridNode[] = allNodes.map((node) => ({
  ...node,
  connectionIds: connectionMap.get(node.id) ?? []
}));

export const gridEdges = edges;

export function getVisibleTier(zoom: number): 1 | 2 | 3 {
  if (zoom < 15.8) {
    return 1;
  }

  if (zoom < 16.9) {
    return 2;
  }

  return 3;
}

export function getNodeById(nodeId: string) {
  return gridNodes.find((node) => node.id === nodeId) ?? null;
}

export function getConnectedNodes(nodeId: string) {
  const node = getNodeById(nodeId);

  if (!node) {
    return [];
  }

  return node.connectionIds
    .map((connectionId) => getNodeById(connectionId))
    .filter((candidate): candidate is GridNode => Boolean(candidate));
}

const criticalNodes = gridNodes.filter((node) => node.status !== "stable");
const stableStrategicEdges = gridEdges.filter((edge) => edge.tier <= 2 && edge.status === "stable").length;
const readinessScore = Math.max(
  74,
  Math.min(
    96,
    Math.round(
      gridNodes.reduce((sum, node) => sum + node.metrics.healthScore, 0) / gridNodes.length -
        criticalNodes.length * 1.3 +
        stableStrategicEdges * 0.35
    )
  )
);

export const gridStats = {
  totalNodes: gridNodes.length,
  overloadedTransformers: gridNodes.filter(
    (node) => node.type === "transformer" && node.metrics.currentLoadKw / node.metrics.capacityKw >= 0.88
  ).length,
  activeSubstations: gridNodes.filter((node) => node.type === "substation").length,
  averageHealth: Math.round(
    gridNodes.reduce((sum, node) => sum + node.metrics.healthScore, 0) / gridNodes.length
  ),
  healthyPaths: stableStrategicEdges,
  criticalRiskCount: criticalNodes.length,
  readinessScore
};

export const liveAlerts = [
  {
    id: "alert-1",
    tone: "critical" as const,
    title: "TR-04 overload rising",
    timestamp: "00:12:18 UTC"
  },
  {
    id: "alert-2",
    tone: "warning" as const,
    title: "SS-02 voltage instability detected",
    timestamp: "00:11:02 UTC"
  },
  {
    id: "alert-3",
    tone: "stable" as const,
    title: "Hospital backup path activated",
    timestamp: "00:09:44 UTC"
  },
  {
    id: "alert-4",
    tone: "warning" as const,
    title: "Industrial Zone load spike",
    timestamp: "00:07:31 UTC"
  }
];

export const crankingPathStatus = {
  route: "BESS-01 -> SS-01 -> SS-03 -> PP-01",
  confidencePct: 92,
  successProbabilityPct: 89,
  restorationTimeMin: 18
};

export const emergencyPriorityQueue = [
  "Power Plant",
  "Hospital",
  "Water System",
  "Control Room",
  "Residential Backup"
];

function createNode(
  id: string,
  name: string,
  type: GridNodeType,
  position: [number, number],
  zone: string,
  sequence: number
): BaseNode {
  const metrics = createMetrics(type, sequence);
  const utilization = metrics.currentLoadKw / metrics.capacityKw;
  const status: GridStatus =
    utilization >= 0.95 || metrics.riskLevel === "High"
      ? "critical"
      : utilization >= 0.84 || metrics.riskLevel === "Elevated"
        ? "warning"
        : "stable";

  return {
    id,
    name,
    type,
    position,
    tier: TIER_BY_TYPE[type],
    zone,
    status,
    metrics
  };
}

function createMetrics(type: GridNodeType, sequence: number): GridNodeMetrics {
  const wave = Math.sin(sequence * 1.27);
  const crest = Math.cos(sequence * 0.81);
  const typeDefaults: Record<GridNodeType, { min: number; max: number; baseLoad: number; voltage: number }> = {
    bess: { min: 3200, max: 4200, baseLoad: 0.66, voltage: 33 },
    powerPlant: { min: 6100, max: 7200, baseLoad: 0.12, voltage: 66 },
    substation: { min: 1800, max: 2600, baseLoad: 0.71, voltage: 33 },
    transformer: { min: 340, max: 620, baseLoad: 0.79, voltage: 11 },
    house: { min: 8, max: 16, baseLoad: 0.62, voltage: 0.24 },
    hospital: { min: 720, max: 1100, baseLoad: 0.76, voltage: 11 },
    industry: { min: 860, max: 1320, baseLoad: 0.8, voltage: 11 },
    controlRoom: { min: 120, max: 240, baseLoad: 0.57, voltage: 11 }
  };

  const defaults = typeDefaults[type];
  const capacityKw = Math.round(defaults.min + (defaults.max - defaults.min) * ((wave + 1) / 2));
  const volatility = 0.08 + ((crest + 1) / 2) * 0.14;
  const currentLoadKw =
    type === "powerPlant"
      ? 0
      : Math.round(capacityKw * Math.min(0.98, defaults.baseLoad + volatility - (type === "controlRoom" ? 0.06 : 0)));
  const utilization = currentLoadKw / Math.max(capacityKw, 1);
  const healthScore = Math.max(72, Math.min(97, Math.round(91 - ((wave + 1) / 2) * 13 + ((crest + 1) / 2) * 6)));
  const voltageKv = Number((defaults.voltage + Math.sin(sequence * 0.44) * (type === "house" ? 0.02 : 0.28)).toFixed(2));
  const currentAmp = Math.max(
    8,
    Math.round(((currentLoadKw * 1000) / (Math.max(voltageKv, 0.24) * 1732)) * (type === "house" ? 0.7 : 1.05))
  );
  const frequencyHz = Number((49.86 + ((crest + 1) / 2) * 0.26).toFixed(2));
  const voltageStability: VoltageStability =
    utilization < 0.68 ? "Excellent" : utilization < 0.84 ? "Good" : utilization < 0.92 ? "Watch" : "Volatile";
  const faultHistory: FaultHistory =
    healthScore >= 91 ? "Minimal" : healthScore >= 85 ? "Low" : healthScore >= 78 ? "Moderate" : "Elevated";
  const maintenanceDueDays = Math.max(3, 24 - ((sequence * 2) % 16));
  const riskLevel: RiskLevel =
    utilization >= 0.95 || healthScore <= 75
      ? "High"
      : utilization >= 0.86 || healthScore <= 80
        ? "Elevated"
        : utilization >= 0.72
          ? "Medium"
          : "Low";
  const surgeRisk: "Low" | "Moderate" | "Elevated" =
    utilization >= 0.9 ? "Elevated" : utilization >= 0.75 ? "Moderate" : "Low";

  if (type === "powerPlant") {
    return {
      capacityKw,
      currentLoadKw: 0,
      healthScore: 82,
      faultHistory: "Moderate",
      maintenanceDueDays: 5,
      voltageStability: "Watch",
      riskLevel: "Elevated",
      voltageKv: 66,
      currentAmp: 0,
      frequencyHz: 49.92,
      surgeRisk: "Moderate"
    };
  }

  return {
    capacityKw,
    currentLoadKw,
    healthScore,
    faultHistory,
    maintenanceDueDays,
    voltageStability,
    riskLevel,
    voltageKv,
    currentAmp,
    frequencyHz,
    surgeRisk
  };
}

function sampleCorridorPoint(
  [[startLat, startLng], [endLat, endLng]]: [[number, number], [number, number]],
  pointIndex: number,
  corridorIndex: number
): [number, number] {
  const t = (pointIndex + 1) / 9;
  const lat = startLat + (endLat - startLat) * t;
  const lng = startLng + (endLng - startLng) * t;
  const dx = endLng - startLng;
  const dy = endLat - startLat;
  const length = Math.sqrt(dx * dx + dy * dy) || 1;
  const offset = (((pointIndex % 3) - 1) * 0.00008) + Math.sin((corridorIndex + 1) * (pointIndex + 2)) * 0.00003;
  const perpendicularLat = -(dx / length) * offset;
  const perpendicularLng = (dy / length) * offset;

  return [lat + perpendicularLat, lng + perpendicularLng];
}

function createEdges(nodes: BaseNode[]) {
  const nodeById = new Map(nodes.map((node) => [node.id, node]));
  const list: GridEdge[] = [];
  const seen = new Set<string>();

  const connect = (sourceId: string, targetId: string) => {
    const key = [sourceId, targetId].sort().join("::");

    if (seen.has(key)) {
      return;
    }

    const source = nodeById.get(sourceId);
    const target = nodeById.get(targetId);

    if (!source || !target) {
      return;
    }

    seen.add(key);
    const tier = Math.max(source.tier, target.tier) as 1 | 2 | 3;
    const loadPct =
      (source.metrics.currentLoadKw + target.metrics.currentLoadKw) /
      Math.max(source.metrics.capacityKw + target.metrics.capacityKw, 1);

    list.push({
      id: `${sourceId}-${targetId}`,
      sourceId,
      targetId,
      tier,
      loadPct,
      status: loadPct >= 0.9 ? "critical" : loadPct >= 0.78 ? "warning" : "stable"
    });
  };

  [
    ["BESS-01", "SS-01"],
    ["SS-01", "SS-02"],
    ["SS-01", "SS-03"],
    ["SS-03", "PP-01"],
    ["SS-02", "PP-01"]
  ].forEach(([sourceId, targetId]) => connect(sourceId, targetId));

  const transformers = nodes.filter((node) => node.type === "transformer");
  const substations = nodes.filter((node) => node.type === "substation");
  const houses = nodes.filter((node) => node.type === "house");
  const hospital = nodes.filter((node) => node.type === "hospital");
  const industries = nodes.filter((node) => node.type === "industry");
  const controlRooms = nodes.filter((node) => node.type === "controlRoom");

  transformers.forEach((transformer) => {
    nearest(transformer, substations, 1).forEach((substation) => connect(transformer.id, substation.id));
    nearest(transformer, transformers.filter((candidate) => candidate.id !== transformer.id), 1).forEach((peer) =>
      connect(transformer.id, peer.id)
    );
  });

  houses.forEach((house) => {
    nearest(house, transformers, 1).forEach((transformer) => connect(house.id, transformer.id));
  });

  hospital.forEach((node) => {
    nearest(node, transformers, 1).forEach((transformer) => connect(node.id, transformer.id));
  });

  industries.forEach((node) => {
    nearest(node, transformers, 1).forEach((transformer) => connect(node.id, transformer.id));
  });

  controlRooms.forEach((node) => {
    nearest(node, substations, 1).forEach((substation) => connect(node.id, substation.id));
  });

  return list;
}

function nearest<T extends Pick<BaseNode, "position" | "id">>(
  origin: Pick<BaseNode, "position" | "id">,
  candidates: T[],
  count: number
) {
  return [...candidates]
    .sort((left, right) => distanceBetween(origin.position, left.position) - distanceBetween(origin.position, right.position))
    .slice(0, count);
}

function distanceBetween([latA, lngA]: [number, number], [latB, lngB]: [number, number]) {
  const lat = latA - latB;
  const lng = lngA - lngB;
  return Math.sqrt(lat * lat + lng * lng);
}
