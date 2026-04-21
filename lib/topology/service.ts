import { fetchNeo4jStrategicPaths, syncSnapshotToNeo4j } from "@/lib/topology/neo4j";
import { readRecoveryZoneConfig, writeRecoveryZoneConfig, writeRecoveryZoneDerivedState } from "@/lib/topology/repository";
import type {
  GridTopologySnapshot,
  MaintenanceRisk,
  RawControlRoomAsset,
  RawHospitalAsset,
  RawHouseAsset,
  RawIndustryAsset,
  RawPowerPlantAsset,
  RiskStatus,
  RawStrategicLine,
  RawSubstationAsset,
  RawTransformerAsset,
  RecoveryZoneConfig,
  RouteCandidate,
  SnapshotEdge,
  SnapshotNode,
  TopologyMutationPayload,
  TopologyNodeType
} from "@/lib/topology/types";

const ROOT_TYPES = new Set<TopologyNodeType>(["bess", "powerPlant", "substation", "transformer", "hospital", "industry", "waterSystem", "controlRoom", "house"]);
const STRATEGIC_TYPES = new Set<TopologyNodeType>(["bess", "powerPlant", "substation", "transformer"]);

const DEFAULT_POWER_FACTOR = 0.85;

const CRITICAL_TAGS: Record<TopologyNodeType, string> = {
  bess: "Black Start Source",
  powerPlant: "Restoration Target",
  substation: "Switching Backbone",
  transformer: "Distribution Coupling",
  hospital: "Critical Medical Load",
  industry: "Industrial Load",
  waterSystem: "Water Continuity",
  controlRoom: "Operations Command",
  house: "Residential Load"
};

type ComputedTransformerAsset = RawTransformerAsset & {
  current_load_kW: number;
  current_A: number;
  load_percentage: number;
  risk_status: RiskStatus;
};

type ComputedSubstationAsset = RawSubstationAsset & {
  incoming_load_kW: number;
  outgoing_load_kW: number;
  overload_status: boolean;
};

export async function getGridTopologySnapshot() {
  const config = await readRecoveryZoneConfig();
  return buildGridTopologySnapshot(config);
}

async function buildGridTopologySnapshot(config: RecoveryZoneConfig) {
  const housePositions = buildHousePositionMap(config);
  const derivedTransformers = deriveTransformerLoads(config);
  const derivedSubstations = deriveSubstationLoads(config, derivedTransformers);
  const nodes = buildSnapshotNodes(config, housePositions, derivedTransformers, derivedSubstations);
  const edges = buildSnapshotEdges(config, housePositions, nodes);
  const routes = await deriveRouteCandidates(config, nodes, edges, derivedTransformers, derivedSubstations);

  const validFreqs = nodes.map((node) => node.metrics.frequencyHz).filter((f) => typeof f === "number" && !isNaN(f));
  const averageFrequencyHz = validFreqs.length > 0
    ? Math.round((validFreqs.reduce((sum, f) => sum + f, 0) / validFreqs.length) * 100) / 100
    : 50.00;
  const bestRoute = routes[0];
  const stripMetrics = [
    { label: "Total Nodes", value: String(nodes.length) },
    {
      label: "Critical Assets",
      value: String(nodes.filter((node) => ["hospital", "waterSystem", "controlRoom", "bess", "powerPlant"].includes(node.type)).length)
    },
    { label: "Alternate Paths", value: String(routes.length) },
    {
      label: "Dependency Risk",
      value:
        nodes.some((node) => node.type === "transformer" && node.metrics.riskStatus === "High")
          ? "High"
          : nodes.some((node) => node.type === "transformer" && node.metrics.riskStatus === "Elevated")
            ? "Moderate"
            : "Low"
    },
    { label: "Topology Stability", value: `${Math.round(bestRoute.stabilityScore)}%` }
  ];

  const snapshot: GridTopologySnapshot = {
    zone: config.metadata,
    generatedAtUtc: new Date().toISOString(),
    systemStatus: bestRoute.confidenceScore >= 80 ? "Stable" : "Watch",
    averageFrequencyHz,
    stripMetrics,
    defaultSelectedNodeId: "TR-04",
    highlightedRouteId: bestRoute.id,
    nodes,
    edges,
    routes
  };

  return snapshot;
}

export async function addTopologyAsset(payload: TopologyMutationPayload) {
  const currentConfig = await readRecoveryZoneConfig();
  const nextConfig = appendAssetToConfig(currentConfig, payload);
  const snapshot = await buildGridTopologySnapshot(nextConfig);
  await writeRecoveryZoneConfig(nextConfig);

  try {
    const synced = await syncSnapshotToNeo4j(snapshot);

    if (!synced) {
      throw new Error("Neo4j sync is required before persisting topology mutations.");
    }

    await writeRecoveryZoneDerivedState(snapshot);
    return snapshot;
  } catch (error) {
    await writeRecoveryZoneConfig(currentConfig);
    const rollbackSnapshot = await buildGridTopologySnapshot(currentConfig);
    await writeRecoveryZoneDerivedState(rollbackSnapshot);
    throw error;
  }
}

export async function syncTopologyGraph() {
  const snapshot = await getGridTopologySnapshot();
  const synced = await syncSnapshotToNeo4j(snapshot);

  if (synced) {
    await writeRecoveryZoneDerivedState(snapshot);
  }

  return synced;
}

function appendAssetToConfig(config: RecoveryZoneConfig, payload: TopologyMutationPayload) {
  const nextConfig = structuredClone(config);

  if (payload.assetType === "house") {
    const house = payload.asset as unknown as RawHouseAsset;
    ensureUniqueAssetId(nextConfig.houses, "house_id", house.house_id, "House");
    ensureStreetExists(nextConfig, house.street_id);
    relinkTransformerOwnership(nextConfig, house.connected_transformer, "connected_houses", house.house_id);
    nextConfig.houses.push(house);
    return nextConfig;
  }

  if (payload.assetType === "hospital") {
    const hospital = payload.asset as unknown as RawHospitalAsset;
    ensureUniqueAssetId(nextConfig.hospitals, "hospital_id", hospital.hospital_id, "Hospital");
    relinkTransformerOwnership(nextConfig, hospital.connected_transformer, "connected_hospitals", hospital.hospital_id);
    nextConfig.hospitals.push(hospital);
    return nextConfig;
  }

  if (payload.assetType === "industry") {
    const industry = payload.asset as unknown as RawIndustryAsset;
    ensureUniqueAssetId(nextConfig.industries, "industry_id", industry.industry_id, "Industry");
    relinkTransformerOwnership(nextConfig, industry.connected_transformer, "connected_industries", industry.industry_id);
    nextConfig.industries.push(industry);
    return nextConfig;
  }

  const transformerAsset = payload.asset as unknown as RawTransformerAsset & { strategic_lines?: RawStrategicLine[] };
  ensureUniqueAssetId(nextConfig.transformers, "transformer_id", transformerAsset.transformer_id, "Transformer");
  nextConfig.transformers.push(transformerAsset);

  if (transformerAsset.strategic_lines?.length) {
    nextConfig.strategic_lines.push(...transformerAsset.strategic_lines);
  }

  return nextConfig;
}

function ensureStreetExists(config: RecoveryZoneConfig, streetId: string) {
  if (!config.streets.some((street) => street.street_id === streetId)) {
    throw new Error(`Street ${streetId} does not exist in the recovery zone.`);
  }
}

function ensureUniqueAssetId<T, K extends keyof T>(
  items: T[],
  key: K,
  value: T[K],
  label: string
) {
  if (items.some((item) => item[key] === value)) {
    throw new Error(`${label} ${value} already exists.`);
  }
}

function relinkTransformerOwnership(
  config: RecoveryZoneConfig,
  transformerId: string,
  field: "connected_houses" | "connected_hospitals" | "connected_industries",
  assetId: string
) {
  const transformer = config.transformers.find((entry) => entry.transformer_id === transformerId);

  if (!transformer) {
    throw new Error(`Transformer ${transformerId} does not exist.`);
  }

  config.transformers.forEach((entry) => {
    entry[field] = entry[field].filter((connectedId) => connectedId !== assetId);
  });

  if (!transformer[field].includes(assetId)) {
    transformer[field].push(assetId);
  }
}

function buildHousePositionMap(config: RecoveryZoneConfig) {
  const groupedHouses = new Map<string, RawHouseAsset[]>();

  config.houses.forEach((house) => {
    const houses = groupedHouses.get(house.street_id) ?? [];
    houses.push(house);
    groupedHouses.set(house.street_id, houses);
  });

  const positionMap = new Map<string, [number, number]>();

  config.streets.forEach((street, streetIndex) => {
    const streetHouses = groupedHouses.get(street.street_id) ?? [];
    streetHouses.forEach((house, index) => {
      positionMap.set(house.house_id, interpolateStreetPoint(street.start, street.end, index, streetHouses.length, streetIndex));
    });
  });

  return positionMap;
}

function interpolateStreetPoint(
  [startLat, startLng]: [number, number],
  [endLat, endLng]: [number, number],
  index: number,
  total: number,
  streetIndex: number
): [number, number] {
  const t = (index + 1) / (total + 1);
  const lat = startLat + (endLat - startLat) * t;
  const lng = startLng + (endLng - startLng) * t;
  const dx = endLng - startLng;
  const dy = endLat - startLat;
  const length = Math.sqrt(dx * dx + dy * dy) || 1;
  const offset = (((index % 2) * 2 - 1) * 0.000055) + Math.sin((streetIndex + 1) * (index + 1)) * 0.00002;
  const perpendicularLat = -(dx / length) * offset;
  const perpendicularLng = (dy / length) * offset;
  return [lat + perpendicularLat, lng + perpendicularLng];
}

function deriveTransformerLoads(config: RecoveryZoneConfig) {
  const houseLoadByTransformer = sumBy(config.houses, (house) => house.connected_transformer, (house) => house.current_consumption_kW);
  const hospitalLoadByTransformer = sumBy(config.hospitals, (hospital) => hospital.connected_transformer, (hospital) => hospital.critical_load_kW);
  const industryLoadByTransformer = sumBy(config.industries, (industry) => industry.connected_transformer, (industry) => industry.heavy_load_requirement_kW);
  const waterLoadByTransformer = sumBy(config.water_systems, (waterSystem) => waterSystem.connected_transformer, (waterSystem) => waterSystem.current_load_kW);
  const controlLoadByTransformer = sumBy(config.control_rooms, (controlRoom) => controlRoom.connected_transformer, (controlRoom) => controlRoom.current_load_kW);

  return config.transformers.map((transformer) => {
    const baseLoadKw = transformer.base_load_kW ?? 0;
    const connectedLoad =
      (houseLoadByTransformer.get(transformer.transformer_id) ?? 0) +
      (hospitalLoadByTransformer.get(transformer.transformer_id) ?? 0) +
      (industryLoadByTransformer.get(transformer.transformer_id) ?? 0) +
      (waterLoadByTransformer.get(transformer.transformer_id) ?? 0) +
      (controlLoadByTransformer.get(transformer.transformer_id) ?? 0) +
      baseLoadKw;

    const currentLoadKva = connectedLoad / DEFAULT_POWER_FACTOR;
    const capacityKva = transformer.capacity_kva || 1.0;
    const loadPercentage = round2((currentLoadKva / capacityKva) * 100);
    const currentAmp = Math.round((currentLoadKva * 1000) / (Math.sqrt(3) * 415));
    const voltageStability = deriveVoltageStability(loadPercentage, transformer.voltage_stability, transformer.safe_loading_threshold_pct, transformer.critical_loading_threshold_pct);
    const riskStatus = deriveRiskStatus(
      loadPercentage,
      transformer.safe_loading_threshold_pct,
      transformer.critical_loading_threshold_pct,
      transformer.health_score,
      transformer.fault_history,
      transformer.surge_risk,
      transformer.maintenance_risk,
      voltageStability
    );

    return {
      ...transformer,
      current_load_kW: round2(connectedLoad),
      current_load_kva: round2(currentLoadKva),
      current_A: currentAmp,
      load_percentage: loadPercentage,
      risk_status: riskStatus,
      voltage_stability: voltageStability,
      frequency_Hz: round2(50 - Math.min(0.12, loadPercentage / 1000))
    };
  });
}

function deriveSubstationLoads(config: RecoveryZoneConfig, transformers: ComputedTransformerAsset[]) {
  const transformerMap = new Map(transformers.map((transformer) => [transformer.transformer_id, transformer]));
  const transformerIdsBySubstation = new Map<string, string[]>();

  config.strategic_lines.forEach((line) => {
    if (line.source_id.startsWith("SS-") && line.target_id.startsWith("TR-")) {
      const list = transformerIdsBySubstation.get(line.source_id) ?? [];
      list.push(line.target_id);
      transformerIdsBySubstation.set(line.source_id, list);
    }
  });

  return config.substations.map((substation) => {
    const connectedTransformers = transformerIdsBySubstation.get(substation.substation_id) ?? [];
    const outgoingLoad = connectedTransformers.reduce((sum, transformerId) => sum + (transformerMap.get(transformerId)?.current_load_kW ?? 0), 0);
    const incomingLoad = round2(outgoingLoad * 1.025);
    const overloadStatus = outgoingLoad / DEFAULT_POWER_FACTOR > substation.nominal_capacity_kva * (substation.safe_loading_threshold_pct / 100);

    return {
      ...substation,
      transformer_count: connectedTransformers.length || substation.transformer_count,
      outgoing_load_kW: round2(outgoingLoad),
      incoming_load_kW: incomingLoad,
      overload_status: overloadStatus
    };
  });
}

function buildSnapshotNodes(
  config: RecoveryZoneConfig,
  housePositions: Map<string, [number, number]>,
  transformers: ComputedTransformerAsset[],
  substations: ComputedSubstationAsset[]
) {
  const nodes: SnapshotNode[] = [];
  const transformerMap = new Map(transformers.map((transformer) => [transformer.transformer_id, transformer]));

  nodes.push({
    id: config.bess.node_id,
    type: "bess",
    name: config.bess.name,
    zone: config.metadata.zone_name,
    location: config.bess.location,
    position: config.bess.position,
    tier: 1,
    status: config.bess.operational_status,
    criticalTag: CRITICAL_TAGS.bess,
    metrics: {
      capacityKva: config.bess.battery_capacity_kWh,
      currentLoadKw: config.bess.discharge_rate_kW,
      voltageKv: config.bess.output_voltage_kV,
      currentAmp: config.bess.output_current_A,
      frequencyHz: 50,
      loadPercentage: round2(((config.bess.discharge_rate_kW / DEFAULT_POWER_FACTOR) / (config.bess.battery_capacity_kWh / 1.0)) * 100),
      healthScore: config.bess.health_score,
      voltageStability: "Excellent",
      surgeRisk: "Low",
      faultHistory: "Low",
      maintenanceDueDays: 30,
      riskStatus: "Low"
    },
    dependencies: {
      connectedHouses: 0,
      connectedIndustries: 0,
      connectedHospitals: 0,
      connectedWaterSystems: 0,
      connectedControlRooms: 0,
      backupPaths: config.bess.connected_substations,
      connectedSubstations: config.bess.connected_substations
    },
    diagnostics: {
      battery_capacity_kWh: config.bess.battery_capacity_kWh,
      current_charge_percent: config.bess.current_charge_percent,
      discharge_rate_kW: config.bess.discharge_rate_kW,
      backup_duration_h: config.bess.backup_duration_h,
      connected_substations: config.bess.connected_substations
    }
  });

  nodes.push(buildPowerPlantNode(config.power_plant));
  substations.forEach((substation) => nodes.push(buildSubstationNode(substation)));
  transformers.forEach((transformer) => nodes.push(buildTransformerNode(transformer, config)));
  config.hospitals.forEach((hospital) => nodes.push(buildHospitalNode(hospital)));
  config.industries.forEach((industry) => nodes.push(buildIndustryNode(industry)));
  config.water_systems.forEach((waterSystem) => nodes.push(buildWaterSystemNode(waterSystem)));
  config.control_rooms.forEach((controlRoom) => nodes.push(buildControlRoomNode(controlRoom)));

  config.houses.forEach((house) => {
    const transformer = transformerMap.get(house.connected_transformer);
    const currentAmp = Math.round((house.current_consumption_kW * 1000) / 230);
    nodes.push({
      id: house.house_id,
      type: "house",
      name: house.house_id,
      zone: config.metadata.zone_name,
      location: house.location,
      position: housePositions.get(house.house_id) ?? config.metadata.center,
      tier: 3,
      status: house.power_status,
      criticalTag: CRITICAL_TAGS.house,
      metrics: {
        capacityKva: house.expected_load_kW / DEFAULT_POWER_FACTOR,
        currentLoadKw: house.current_consumption_kW,
        voltageKv: 0.23,
        currentAmp,
        frequencyHz: 49.99,
        loadPercentage: round2(((house.current_consumption_kW / DEFAULT_POWER_FACTOR) / (house.expected_load_kW / DEFAULT_POWER_FACTOR)) * 100),
        healthScore: transformer?.health_score ?? 88,
        voltageStability: transformer?.voltage_stability ?? "Good",
        surgeRisk: transformer?.surge_risk ?? "Low",
        faultHistory: transformer?.fault_history ?? "Low",
        maintenanceDueDays: transformer?.maintenance_due_days ?? 20,
        riskStatus: transformer?.risk_status ?? "Low"
      },
      dependencies: {
        connectedHouses: 0,
        connectedIndustries: 0,
        connectedHospitals: 0,
        connectedWaterSystems: 0,
        connectedControlRooms: 0,
        backupPaths: house.backup_required ? [house.connected_transformer] : [],
        connectedSubstations: [],
        connectedTransformer: house.connected_transformer
      },
      diagnostics: {
        priority_type: house.priority_type,
        voltage_requirement_V: house.voltage_requirement_V,
        backup_required: house.backup_required,
        connected_transformer: house.connected_transformer
      }
    });
  });

  return nodes.filter((node) => ROOT_TYPES.has(node.type));
}

function buildPowerPlantNode(powerPlant: RawPowerPlantAsset): SnapshotNode {
  return {
    id: powerPlant.plant_id,
    type: "powerPlant",
    name: powerPlant.name,
    zone: "Recovery Zone A",
    location: powerPlant.location,
    position: powerPlant.position,
    tier: 1,
    status: powerPlant.operational_status,
    criticalTag: CRITICAL_TAGS.powerPlant,
    metrics: {
      capacityKva: (powerPlant.generation_capacity_MW * 1000) / DEFAULT_POWER_FACTOR,
      currentLoadKw: powerPlant.load_demand_MW * 1000,
      voltageKv: powerPlant.voltage_level_kV,
      currentAmp: Math.round((powerPlant.active_output_MW * 1000000) / (Math.sqrt(3) * powerPlant.voltage_level_kV * 1000)),
      frequencyHz: powerPlant.frequency_Hz,
      loadPercentage: round2((powerPlant.load_demand_MW / powerPlant.generation_capacity_MW) * 100),
      healthScore: 88,
      voltageStability: "Good",
      surgeRisk: "Moderate",
      faultHistory: "Moderate",
      maintenanceDueDays: 9,
      riskStatus: "Medium"
    } as SnapshotNode["metrics"],
    dependencies: {
      connectedHouses: 0,
      connectedIndustries: 0,
      connectedHospitals: 0,
      connectedWaterSystems: 0,
      connectedControlRooms: 0,
      backupPaths: powerPlant.connected_substations,
      connectedSubstations: powerPlant.connected_substations
    },
    diagnostics: {
      generation_capacity_MW: powerPlant.generation_capacity_MW,
      active_output_MW: powerPlant.active_output_MW,
      load_demand_MW: powerPlant.load_demand_MW,
      restoration_priority: powerPlant.restoration_priority
    }
  };
}

function buildSubstationNode(substation: ComputedSubstationAsset): SnapshotNode {
  return {
    id: substation.substation_id,
    type: "substation",
    name: substation.name,
    zone: "Recovery Zone A",
    location: substation.location,
    position: substation.position,
    tier: 1,
    status: substation.switching_status === "closed" ? "online" : "standby",
    criticalTag: CRITICAL_TAGS.substation,
    metrics: {
      capacityKva: substation.nominal_capacity_kva,
      currentLoadKw: substation.outgoing_load_kW,
      voltageKv: substation.voltage_level_kV,
      currentAmp: Math.round((substation.outgoing_load_kW * 1000) / (Math.sqrt(3) * substation.voltage_level_kV * 1000)),
      frequencyHz: round2(49.99 - Math.min(0.08, substation.outgoing_load_kW / 100000)),
      loadPercentage: metricsLoadPct(substation.outgoing_load_kW, substation.nominal_capacity_kva),
      healthScore: substation.health_score,
      voltageStability:
        metricsLoadPct(substation.outgoing_load_kW, substation.nominal_capacity_kva) >= substation.critical_loading_threshold_pct
          ? "Volatile"
          : substation.overload_status
            ? "Watch"
            : "Good",
      surgeRisk:
        substation.maintenance_risk === "Critical"
          ? "Elevated"
          : substation.overload_status || substation.maintenance_risk === "Elevated"
            ? "Moderate"
            : "Low",
      faultHistory:
        substation.maintenance_risk === "Critical"
          ? "Elevated"
          : substation.health_score >= 90
            ? "Low"
            : "Moderate",
      maintenanceDueDays: 18,
      maintenanceRisk: substation.maintenance_risk,
      riskStatus: deriveSubstationRiskStatus(substation)
    },
    dependencies: {
      connectedHouses: 0,
      connectedIndustries: 0,
      connectedHospitals: 0,
      connectedWaterSystems: 0,
      connectedControlRooms: 0,
      backupPaths: Array.from({ length: substation.backup_feeder_count }, (_, index) => `Feeder ${index + 1}`),
      connectedSubstations: []
    },
    diagnostics: {
      transformer_count: substation.transformer_count,
      incoming_load_kW: substation.incoming_load_kW,
      outgoing_load_kW: substation.outgoing_load_kW,
      backup_feeder_count: substation.backup_feeder_count,
      overload_status: substation.overload_status,
      safe_loading_threshold_pct: substation.safe_loading_threshold_pct,
      critical_loading_threshold_pct: substation.critical_loading_threshold_pct,
      maintenance_risk: substation.maintenance_risk
    }
  };
}

function buildTransformerNode(transformer: ComputedTransformerAsset, config: RecoveryZoneConfig): SnapshotNode {
  return {
    id: transformer.transformer_id,
    type: "transformer",
    name: transformer.name,
    zone: "Recovery Zone A",
    location: transformer.location,
    position: transformer.position,
    tier: 2,
    status: transformer.risk_status === "High" ? "standby" : "online",
    criticalTag: CRITICAL_TAGS.transformer,
    metrics: {
      capacityKva: transformer.capacity_kva,
      currentLoadKw: transformer.current_load_kW,
      voltageKv: transformer.nominal_voltage_primary_kV,
      currentAmp: transformer.current_A,
      frequencyHz: transformer.frequency_Hz,
      loadPercentage: transformer.load_percentage,
      healthScore: transformer.health_score,
      voltageStability: transformer.voltage_stability,
      surgeRisk: transformer.surge_risk,
      faultHistory: transformer.fault_history,
      maintenanceDueDays: transformer.maintenance_due_days,
      maintenanceRisk: transformer.maintenance_risk,
      riskStatus: transformer.risk_status
    },
    dependencies: {
      connectedHouses: transformer.connected_houses.length,
      connectedIndustries: transformer.connected_industries.length,
      connectedHospitals: transformer.connected_hospitals.length,
      connectedWaterSystems: transformer.connected_water_systems.length,
      connectedControlRooms: transformer.connected_control_rooms.length,
      backupPaths: transformer.backup_paths,
      connectedSubstations: config.strategic_lines
        .filter((line) => line.target_id === transformer.transformer_id && line.source_id.startsWith("SS-"))
        .map((line) => line.source_id)
    },
    diagnostics: {
      connected_houses: transformer.connected_houses,
      connected_industries: transformer.connected_industries,
      connected_hospitals: transformer.connected_hospitals,
      connected_water_systems: transformer.connected_water_systems,
      connected_control_rooms: transformer.connected_control_rooms,
      backup_paths: transformer.backup_paths,
      safe_loading_threshold_pct: transformer.safe_loading_threshold_pct,
      critical_loading_threshold_pct: transformer.critical_loading_threshold_pct,
      maintenance_risk: transformer.maintenance_risk,
      base_load_kW: transformer.base_load_kW ?? 0
    }
  };
}

function buildHospitalNode(hospital: RawHospitalAsset): SnapshotNode {
  return {
    id: hospital.hospital_id,
    type: "hospital",
    name: hospital.name,
    zone: "Recovery Zone A",
    location: hospital.location,
    position: hospital.position,
    tier: 3,
    status: hospital.current_supply_status,
    criticalTag: CRITICAL_TAGS.hospital,
    metrics: {
      capacityKva: hospital.critical_load_kW / DEFAULT_POWER_FACTOR,
      currentLoadKw: hospital.critical_load_kW,
      voltageKv: 0.415,
      currentAmp: Math.round(((hospital.critical_load_kW / DEFAULT_POWER_FACTOR) * 1000) / (Math.sqrt(3) * 415)),
      frequencyHz: 49.99,
      loadPercentage: 100,
      healthScore: 96,
      voltageStability: "Excellent",
      surgeRisk: "Low",
      faultHistory: "Low",
      maintenanceDueDays: 12,
      riskStatus: "Low"
    },
    dependencies: {
      connectedHouses: 0,
      connectedIndustries: 0,
      connectedHospitals: 0,
      connectedWaterSystems: 0,
      connectedControlRooms: 0,
      backupPaths: [hospital.connected_transformer],
      connectedSubstations: [],
      connectedTransformer: hospital.connected_transformer
    },
    diagnostics: {
      emergency_priority: hospital.emergency_priority,
      backup_required: hospital.backup_required,
      connected_transformer: hospital.connected_transformer
    }
  };
}

function buildIndustryNode(industry: RawIndustryAsset): SnapshotNode {
  return {
    id: industry.industry_id,
    type: "industry",
    name: industry.name,
    zone: "Recovery Zone A",
    location: industry.location,
    position: industry.position,
    tier: 3,
    status: "energized",
    criticalTag: CRITICAL_TAGS.industry,
    metrics: {
      capacityKva: industry.peak_usage_kW / DEFAULT_POWER_FACTOR,
      currentLoadKw: industry.heavy_load_requirement_kW,
      voltageKv: 0.415,
      currentAmp: Math.round(((industry.heavy_load_requirement_kW / DEFAULT_POWER_FACTOR) * 1000) / (Math.sqrt(3) * 415)),
      frequencyHz: 49.97,
      loadPercentage: round2(((industry.heavy_load_requirement_kW / DEFAULT_POWER_FACTOR) / (industry.peak_usage_kW / DEFAULT_POWER_FACTOR)) * 100),
      healthScore: industry.surge_sensitivity === "High" ? 84 : 89,
      voltageStability: industry.surge_sensitivity === "High" ? "Watch" : "Good",
      surgeRisk: industry.surge_sensitivity === "High" ? "Elevated" : industry.surge_sensitivity === "Medium" ? "Moderate" : "Low",
      faultHistory: industry.surge_sensitivity === "High" ? "Moderate" : "Low",
      maintenanceDueDays: 14,
      riskStatus: industry.surge_sensitivity === "High" ? "Elevated" : "Medium"
    },
    dependencies: {
      connectedHouses: 0,
      connectedIndustries: 0,
      connectedHospitals: 0,
      connectedWaterSystems: 0,
      connectedControlRooms: 0,
      backupPaths: [industry.connected_transformer],
      connectedSubstations: [],
      connectedTransformer: industry.connected_transformer
    },
    diagnostics: {
      peak_usage_kW: industry.peak_usage_kW,
      surge_sensitivity: industry.surge_sensitivity,
      operational_priority: industry.operational_priority,
      connected_transformer: industry.connected_transformer
    }
  };
}

function buildWaterSystemNode(waterSystem: RecoveryZoneConfig["water_systems"][number]): SnapshotNode {
  return {
    id: waterSystem.node_id,
    type: "waterSystem",
    name: waterSystem.name,
    zone: "Recovery Zone A",
    location: waterSystem.location,
    position: waterSystem.position,
    tier: 3,
    status: waterSystem.live_status,
    criticalTag: CRITICAL_TAGS.waterSystem,
    metrics: {
      capacityKva: waterSystem.current_load_kW / DEFAULT_POWER_FACTOR,
      currentLoadKw: waterSystem.current_load_kW,
      voltageKv: 0.415,
      currentAmp: Math.round(((waterSystem.current_load_kW / DEFAULT_POWER_FACTOR) * 1000) / (Math.sqrt(3) * 415)),
      frequencyHz: 49.98,
      loadPercentage: 100,
      healthScore: 92,
      voltageStability: "Excellent",
      surgeRisk: "Low",
      faultHistory: "Low",
      maintenanceDueDays: 13,
      riskStatus: "Low"
    },
    dependencies: {
      connectedHouses: 0,
      connectedIndustries: 0,
      connectedHospitals: 0,
      connectedWaterSystems: 0,
      connectedControlRooms: 0,
      backupPaths: [waterSystem.connected_transformer],
      connectedSubstations: [],
      connectedTransformer: waterSystem.connected_transformer
    },
    diagnostics: {
      critical_priority: waterSystem.critical_priority,
      backup_required: waterSystem.backup_required,
      connected_transformer: waterSystem.connected_transformer
    }
  };
}

function buildControlRoomNode(controlRoom: RawControlRoomAsset): SnapshotNode {
  return {
    id: controlRoom.node_id,
    type: "controlRoom",
    name: controlRoom.name,
    zone: "Recovery Zone A",
    location: controlRoom.location,
    position: controlRoom.position,
    tier: 3,
    status: controlRoom.live_status,
    criticalTag: CRITICAL_TAGS.controlRoom,
    metrics: {
      capacityKva: controlRoom.current_load_kW / DEFAULT_POWER_FACTOR,
      currentLoadKw: controlRoom.current_load_kW,
      voltageKv: 0.415,
      currentAmp: Math.round(((controlRoom.current_load_kW / DEFAULT_POWER_FACTOR) * 1000) / (Math.sqrt(3) * 415)),
      frequencyHz: 49.99,
      loadPercentage: 100,
      healthScore: 95,
      voltageStability: "Excellent",
      surgeRisk: "Low",
      faultHistory: "Low",
      maintenanceDueDays: 17,
      riskStatus: "Low"
    },
    dependencies: {
      connectedHouses: 0,
      connectedIndustries: 0,
      connectedHospitals: 0,
      connectedWaterSystems: 0,
      connectedControlRooms: 0,
      backupPaths: [controlRoom.connected_transformer],
      connectedSubstations: [],
      connectedTransformer: controlRoom.connected_transformer
    },
    diagnostics: {
      critical_priority: controlRoom.critical_priority,
      backup_required: controlRoom.backup_required,
      connected_transformer: controlRoom.connected_transformer
    }
  };
}

function buildSnapshotEdges(
  config: RecoveryZoneConfig,
  housePositions: Map<string, [number, number]>,
  nodes: SnapshotNode[]
) {
  const nodeById = new Map(nodes.map((node) => [node.id, node]));
  const strategicEdges: SnapshotEdge[] = config.strategic_lines.map((line) => ({
    id: line.line_id,
    sourceId: line.source_id,
    targetId: line.target_id,
    tier: line.target_id.startsWith("TR-") ? 2 : 1,
    lengthKm: line.length_km,
    voltageKv: line.nominal_voltage_kV,
    lineHealthScore: line.line_health_score,
    surgeProbability: line.surge_probability,
    backupCapable: line.backup_capable,
    status: line.line_health_score >= 92 ? "healthy" : line.line_health_score >= 85 ? "watch" : "risky"
  }));

  const loadEdges: SnapshotEdge[] = [];
  const pushLoadEdge = (sourceId: string, targetId: string, tier: 2 | 3) => {
    const source = nodeById.get(sourceId);
    const target = nodeById.get(targetId);

    if (!source || !target) {
      return;
    }

    const lengthKm = round3(distanceInKm(source.position, target.position));
    loadEdges.push({
      id: `${sourceId}-${targetId}`,
      sourceId,
      targetId,
      tier,
      lengthKm,
      voltageKv: 0.415,
      lineHealthScore: 93,
      surgeProbability: tier === 3 ? 0.05 : 0.08,
      backupCapable: false,
      status: "healthy"
    });
  };

  config.houses.forEach((house) => pushLoadEdge(house.connected_transformer, house.house_id, 3));
  config.hospitals.forEach((hospital) => pushLoadEdge(hospital.connected_transformer, hospital.hospital_id, 3));
  config.industries.forEach((industry) => pushLoadEdge(industry.connected_transformer, industry.industry_id, 3));
  config.water_systems.forEach((waterSystem) => pushLoadEdge(waterSystem.connected_transformer, waterSystem.node_id, 3));
  config.control_rooms.forEach((controlRoom) => pushLoadEdge(controlRoom.connected_transformer, controlRoom.node_id, 3));

  return [...strategicEdges, ...loadEdges];
}

type RouteEvaluation = Omit<RouteCandidate, "id" | "label" | "role">;

async function deriveRouteCandidates(
  config: RecoveryZoneConfig,
  nodes: SnapshotNode[],
  edges: SnapshotEdge[],
  transformers: ComputedTransformerAsset[],
  substations: ComputedSubstationAsset[]
) {
  const nodeById = new Map(nodes.map((node) => [node.id, node]));
  const transformerById = new Map(transformers.map((transformer) => [transformer.transformer_id, transformer]));
  const substationById = new Map(substations.map((substation) => [substation.substation_id, substation]));
  const strategicEdges = edges.filter((edge) => STRATEGIC_TYPES.has(nodeById.get(edge.sourceId)?.type ?? "house") && STRATEGIC_TYPES.has(nodeById.get(edge.targetId)?.type ?? "house"));
  const strategicPaths = (await fetchNeo4jStrategicPaths("BESS-01", "PP-01")) ?? findLocalStrategicPaths(strategicEdges, "BESS-01", "PP-01");
  const transformerPaths = strategicPaths.filter((path) => path.some((nodeId) => nodeById.get(nodeId)?.type === "transformer"));
  const candidatePaths = transformerPaths.length ? transformerPaths : strategicPaths;
  const substationTransformerMap = buildSubstationTransformerMap(config);

  const evaluatedRoutes = candidatePaths
    .filter((path) => path.length >= 3)
    .map((path) =>
      evaluateRoutePath(path, {
        config,
        nodeById,
        strategicEdges,
        transformerById,
        substationById,
        substationTransformerMap
      })
    );

  const corridorBest = Array.from(
    evaluatedRoutes.reduce((map, route) => {
      const key = route.primaryTransformerId ?? route.nodeIds.join(">");
      const current = map.get(key);

      if (!current || route.confidenceScore > current.confidenceScore) {
        map.set(key, route);
      }

      return map;
    }, new Map<string, RouteEvaluation>()).values()
  );

  const validRoutes = corridorBest.filter((route) => route.hardRulePassed).sort((left, right) => right.confidenceScore - left.confidenceScore);
  const rejectedRoutes = corridorBest.filter((route) => !route.hardRulePassed).sort((left, right) => right.confidenceScore - left.confidenceScore);

  const selectedRoutes: RouteEvaluation[] = [];
  const selectedKeys = new Set<string>();

  const pushUnique = (route: RouteEvaluation | undefined) => {
    if (!route) {
      return;
    }

    const key = route.primaryTransformerId ?? route.nodeIds.join(">");

    if (selectedKeys.has(key)) {
      return;
    }

    selectedRoutes.push(route);
    selectedKeys.add(key);
  };

  pushUnique(validRoutes[0] ?? rejectedRoutes[0]);
  pushUnique(validRoutes[1] ?? rejectedRoutes[0] ?? validRoutes[0]);
  pushUnique(rejectedRoutes[0] ?? validRoutes.at(-1));

  [...validRoutes.slice(2), ...rejectedRoutes.slice(1)].forEach((route) => {
    if (selectedRoutes.length < 3) {
      pushUnique(route);
    }
  });

  return selectedRoutes.slice(0, 3).map((route, index) => ({
    ...route,
    id: `path-${String.fromCharCode(97 + index)}`,
    label: `Path ${String.fromCharCode(65 + index)}`,
    role: (index === 0 ? "best" : index === 1 ? "backup" : "risky") as RouteCandidate["role"]
  }));
}

function evaluateRoutePath(
  path: string[],
  context: {
    config: RecoveryZoneConfig;
    nodeById: Map<string, SnapshotNode>;
    strategicEdges: SnapshotEdge[];
    transformerById: Map<string, ComputedTransformerAsset>;
    substationById: Map<string, ComputedSubstationAsset>;
    substationTransformerMap: Map<string, string[]>;
  }
): RouteEvaluation {
  const routeNodes = path.map((nodeId) => context.nodeById.get(nodeId)).filter((node): node is SnapshotNode => Boolean(node));
  const routeEdges = path
    .slice(0, -1)
    .map((nodeId, index) => findEdge(context.strategicEdges, nodeId, path[index + 1]))
    .filter((edge): edge is SnapshotEdge => Boolean(edge));
  const transformerAssets = path
    .map((nodeId) => context.transformerById.get(nodeId))
    .filter((asset): asset is ComputedTransformerAsset => Boolean(asset));
  const substationAssets = path
    .map((nodeId) => context.substationById.get(nodeId))
    .filter((asset): asset is ComputedSubstationAsset => Boolean(asset));
  const primaryTransformer = transformerAssets[0];
  const routeLengthKm = round2(routeEdges.reduce((sum, edge) => sum + edge.lengthKm, 0));
  const switchingComplexity = Math.max(1, path.length - 2);
  const pathIntegrityScore = average(
    [
      ...routeEdges.map((edge) => edge.lineHealthScore),
      ...transformerAssets.map((t) => t.health_score)
    ],
    88
  );
  const lineSurgeProbability = average(routeEdges.map((edge) => edge.surgeProbability * 100), 8);
  const backupAvailability = round2(
    routeEdges.filter((edge) => edge.backupCapable).length +
      transformerAssets.reduce((sum, transformer) => sum + Math.min(2, transformer.backup_paths.length) * 0.5, 0) +
      substationAssets.reduce((sum, substation) => sum + Math.min(2, substation.backup_feeder_count) * 0.35, 0)
  );
  const loadStressScore = round2(
    Math.max(
      ...[
        ...transformerAssets.map((transformer) => transformer.load_percentage),
        ...substationAssets.map((substation) => metricsLoadPct(substation.outgoing_load_kW, substation.nominal_capacity_kva)),
        0
      ]
    )
  );
  const voltageDropPct = round2(routeEdges.reduce((sum, edge) => sum + edge.lengthKm * ((100 - edge.lineHealthScore) / 95), 0));
  const restorationSpeedScore = clamp(100 - routeLengthKm * 8 - switchingComplexity * 7, 30, 98);
  const powerPlantContinuityScore = scorePowerPlantContinuity(routeEdges);
  const hospitalProtectionScore = scoreHospitalProtection(
    context.config,
    transformerAssets,
    substationAssets,
    context.transformerById,
    context.substationTransformerMap
  );
  const dependencyCoverageScore = scoreDependencyCoverage(
    transformerAssets,
    substationAssets,
    context.transformerById,
    context.substationTransformerMap
  );
  const failureProbability = round2(
    clamp(
      (100 - pathIntegrityScore) * 1.35 +
        lineSurgeProbability * 0.45 +
        average(transformerAssets.map((transformer) => maintenancePenalty(transformer.maintenance_risk) + faultPenaltyValue(transformer.fault_history) * 2), 6) +
        average(substationAssets.map((substation) => maintenancePenalty(substation.maintenance_risk) * 0.7), 2) +
        Math.max(0, loadStressScore - 55) * 0.45 +
        (100 - dependencyCoverageScore) * 0.35 +
        (powerPlantContinuityScore < 70 ? 12 : 0),
      5,
      85
    )
  );
  const loadMarginScore = round2(
    average(
      transformerAssets.map((transformer) =>
        clamp(100 - (transformer.load_percentage / transformer.safe_loading_threshold_pct) * 25, 30, 100)
      ),
      90
    )
  );
  const backupRedundancyScore = clamp(backupAvailability * 28 + 15, 30, 100);
  const switchingSimplicityScore = clamp(100 - (switchingComplexity - 1) * 18, 20, 100);
  const routeLengthScore = clamp(100 - routeLengthKm * 18, 20, 100);
  const avgFreq = average(routeNodes.map((node) => node.metrics.frequencyHz), 50);

  const penaltyVoltage = voltageDropPct * 3.0;
  const penaltyOverload = Math.max(0, loadStressScore - 75) * 1.5;
  const penaltyHealth = (100 - pathIntegrityScore) * 0.65;
  const penaltyFreq = Math.abs(50 - avgFreq) * 150;

  const stabilityScore = round2(
    clamp(100 - penaltyVoltage - penaltyOverload - penaltyHealth - penaltyFreq, 0, 100)
  );

  const rejectionReasons = applyHardEliminationRules({
    transformerAssets,
    substationAssets,
    backupAvailability,
    powerPlantContinuityScore,
    failureProbability,
    hospitalProtectionScore,
    dependencyCoverageScore
  });

  const hardRulePassed = rejectionReasons.length === 0;
  const confidenceBase =
    (loadMarginScore || 0) * 0.12 +
    (restorationSpeedScore || 0) * 0.1 +
    (hospitalProtectionScore || 0) * 0.16 +
    (powerPlantContinuityScore || 0) * 0.14 +
    (routeLengthScore || 0) * 0.06 +
    (switchingSimplicityScore || 0) * 0.07 +
    (backupRedundancyScore || 0) * 0.1 +
    (100 - (failureProbability || 0)) * 0.13 +
    (stabilityScore || 0) * 0.06 +
    (dependencyCoverageScore || 0) * 0.06;
  const confidenceScore = round2(
    hardRulePassed
      ? clamp(confidenceBase || 0, 42, 98)
      : clamp((confidenceBase || 0) * Math.exp(-0.18 * (rejectionReasons?.length || 0)), 5, 59)
  );

  return {
    nodeIds: path,
    displayRoute: path.map(formatNodeLabel).join(" -> "),
    loadStressScore,
    routeLengthKm,
    failureProbability,
    backupAvailability,
    stabilityScore,
    voltageDropPct,
    hospitalProtectionScore: round2(hospitalProtectionScore),
    powerPlantContinuityScore: round2(powerPlantContinuityScore),
    restorationSpeedScore: round2(restorationSpeedScore),
    dependencyCoverageScore: round2(dependencyCoverageScore),
    switchingComplexity,
    hardRulePassed,
    rejectionReasons,
    primaryTransformerId: primaryTransformer?.transformer_id ?? null,
    confidenceScore,
    reasons: buildRouteReasons({
      hardRulePassed,
      loadStressScore,
      hospitalProtectionScore,
      powerPlantContinuityScore,
      backupAvailability,
      dependencyCoverageScore,
      restorationSpeedScore,
      rejectionReasons
    })
  };
}

function applyHardEliminationRules({
  transformerAssets,
  substationAssets,
  backupAvailability,
  powerPlantContinuityScore,
  failureProbability,
  hospitalProtectionScore,
  dependencyCoverageScore
}: {
  transformerAssets: ComputedTransformerAsset[];
  substationAssets: ComputedSubstationAsset[];
  backupAvailability: number;
  powerPlantContinuityScore: number;
  failureProbability: number;
  hospitalProtectionScore: number;
  dependencyCoverageScore: number;
}) {
  const reasons: string[] = [];

  transformerAssets.forEach((transformer) => {
    if (transformer.load_percentage > transformer.safe_loading_threshold_pct) {
      reasons.push(`${transformer.transformer_id} exceeds safe loading threshold`);
    }

    if (transformer.maintenance_risk === "Critical") {
      reasons.push(`${transformer.transformer_id} has critical maintenance exposure`);
    }

    if (transformer.voltage_stability === "Volatile") {
      reasons.push(`${transformer.transformer_id} voltage stability is unacceptable`);
    }

    if (
      transformer.voltage_stability === "Watch" &&
      transformer.load_percentage >= transformer.safe_loading_threshold_pct - 5
    ) {
      reasons.push(`${transformer.transformer_id} voltage stability is too weak for restoration duty`);
    }
  });

  substationAssets.forEach((substation) => {
    const loadPct = metricsLoadPct(substation.outgoing_load_kW, substation.nominal_capacity_kva);

    if (loadPct > substation.safe_loading_threshold_pct) {
      reasons.push(`${substation.substation_id} feeder loading exceeds safe substation threshold`);
    }

    if (substation.maintenance_risk === "Critical") {
      reasons.push(`${substation.substation_id} maintenance risk is critical`);
    }
  });

  if (backupAvailability < 2) {
    reasons.push("Route does not retain enough backup redundancy");
  }

  if (hospitalProtectionScore < 72) {
    reasons.push("Hospital backup protection is not sufficient");
  }

  transformerAssets.forEach((t) => {
    if (t.health_score < 30) {
      reasons.push(`${t.transformer_id} health is below safe operational threshold (30%)`);
    }
  });

  if (powerPlantContinuityScore < 70) {
    reasons.push("Power plant continuity is not secure on this ingress route");
  }

  if (failureProbability > 55) {
    reasons.push("Failure probability is above safe restoration tolerance");
  }

  if (dependencyCoverageScore < 60) {
    reasons.push("Critical dependency coverage is too weak");
  }

  return Array.from(new Set(reasons));
}

function buildRouteReasons({
  hardRulePassed,
  loadStressScore,
  hospitalProtectionScore,
  powerPlantContinuityScore,
  backupAvailability,
  dependencyCoverageScore,
  restorationSpeedScore,
  rejectionReasons
}: {
  hardRulePassed: boolean;
  loadStressScore: number;
  hospitalProtectionScore: number;
  powerPlantContinuityScore: number;
  backupAvailability: number;
  dependencyCoverageScore: number;
  restorationSpeedScore: number;
  rejectionReasons: string[];
}) {
  if (!hardRulePassed) {
    return rejectionReasons.slice(0, 6);
  }

  const reasons: string[] = [];

  if (loadStressScore <= 60) {
    reasons.push("Transformer corridor remains inside safe loading margin");
  }

  if (hospitalProtectionScore >= 85) {
    reasons.push("Hospital backup preserved");
  }

  if (powerPlantContinuityScore >= 85) {
    reasons.push("Power plant continuity secured");
  }

  if (backupAvailability >= 3) {
    reasons.push("Alternate fallback available");
  }

  if (dependencyCoverageScore >= 80) {
    reasons.push("Critical dependency coverage remains protected");
  }

  if (restorationSpeedScore >= 75) {
    reasons.push("Switching sequence supports fast restoration");
  }

  return reasons.slice(0, 6);
}

function findLocalStrategicPaths(edges: SnapshotEdge[], startId: string, endId: string) {
  const adjacency = new Map<string, string[]>();

  edges.forEach((edge) => {
    const sourceNeighbors = adjacency.get(edge.sourceId) ?? [];
    sourceNeighbors.push(edge.targetId);
    adjacency.set(edge.sourceId, sourceNeighbors);

    const targetNeighbors = adjacency.get(edge.targetId) ?? [];
    targetNeighbors.push(edge.sourceId);
    adjacency.set(edge.targetId, targetNeighbors);
  });

  const paths: string[][] = [];

  const dfs = (currentId: string, visited: Set<string>, currentPath: string[]) => {
    if (currentPath.length > 6) {
      return;
    }

    if (currentId === endId) {
      paths.push([...currentPath]);
      return;
    }

    const neighbors = adjacency.get(currentId) ?? [];
    neighbors.forEach((neighbor) => {
      if (visited.has(neighbor)) {
        return;
      }

      visited.add(neighbor);
      currentPath.push(neighbor);
      dfs(neighbor, visited, currentPath);
      currentPath.pop();
      visited.delete(neighbor);
    });
  };

  dfs(startId, new Set([startId]), [startId]);
  return paths;
}

function findEdge(edges: SnapshotEdge[], firstId: string, secondId: string) {
  return edges.find(
    (edge) =>
      (edge.sourceId === firstId && edge.targetId === secondId) ||
      (edge.sourceId === secondId && edge.targetId === firstId)
  );
}

function deriveVoltageStability(loadPercentage: number, current: RawTransformerAsset["voltage_stability"]) {
  if (loadPercentage >= 90) {
    return "Volatile";
  }

  if (loadPercentage >= 80) {
    return current === "Excellent" ? "Good" : current;
  }

  return current;
}

function deriveRiskStatus(loadPercentage: number, healthScore: number, faultHistory: string, surgeRisk: string): RiskStatus {
  if (loadPercentage >= 90 || healthScore <= 80 || faultHistory === "Elevated" || surgeRisk === "Elevated") {
    return "High";
  }

  if (loadPercentage >= 75 || healthScore <= 86 || faultHistory === "Moderate" || surgeRisk === "Moderate") {
    return "Elevated";
  }

  if (loadPercentage >= 55) {
    return "Medium";
  }

  return "Low";
}

function sumBy<T>(items: T[], keySelector: (item: T) => string, valueSelector: (item: T) => number) {
  const totals = new Map<string, number>();

  items.forEach((item) => {
    const key = keySelector(item);
    const total = totals.get(key) ?? 0;
    totals.set(key, total + valueSelector(item));
  });

  return totals;
}

function formatNodeLabel(nodeId: string) {
  if (nodeId === "BESS-01") {
    return "BESS";
  }

  if (nodeId === "PP-01") {
    return "Power Plant";
  }

  return nodeId;
}

function faultPenaltyValue(faultHistory: string) {
  switch (faultHistory) {
    case "Elevated":
      return 8;
    case "Moderate":
      return 4;
    case "Low":
      return 2;
    default:
      return 0;
  }
}

function distanceInKm([latA, lngA]: [number, number], [latB, lngB]: [number, number]) {
  const latScale = 111;
  const lngScale = 111 * Math.cos(((latA + latB) / 2) * (Math.PI / 180));
  const latDiff = (latA - latB) * latScale;
  const lngDiff = (lngA - lngB) * lngScale;
  return Math.sqrt(latDiff * latDiff + lngDiff * lngDiff);
}

function buildSubstationTransformerMap(config: RecoveryZoneConfig) {
  const map = new Map<string, string[]>();

  config.strategic_lines.forEach((line) => {
    if (line.source_id.startsWith("SS-") && line.target_id.startsWith("TR-")) {
      const list = map.get(line.source_id) ?? [];
      list.push(line.target_id);
      map.set(line.source_id, list);
    }
  });

  return map;
}

function scorePowerPlantContinuity(edges: SnapshotEdge[]) {
  if (!edges.length) {
    return 0;
  }

  const avgHealth = average(edges.map((edge) => edge.lineHealthScore), 80);
  const surgeRisk = average(edges.map((edge) => edge.surgeProbability), 0.1);
  return clamp(avgHealth * 1.1 - surgeRisk * 150, 0, 100);
}

function scoreHospitalProtection(
  config: RecoveryZoneConfig,
  transformerAssets: ComputedTransformerAsset[],
  substationAssets: ComputedSubstationAsset[],
  transformerById: Map<string, ComputedTransformerAsset>,
  substationTransformerMap: Map<string, string[]>
) {
  const hospitalIds = config.hospitals.map((h) => h.hospital_id);
  let protectedScore = 85;

  transformerAssets.forEach((transformer) => {
    if (transformer.connected_hospitals.some((id) => hospitalIds.includes(id))) {
      if (transformer.risk_status === "High") {
        protectedScore -= 40;
      } else if (transformer.risk_status === "Elevated") {
        protectedScore -= 15;
      }
    }
  });

  return clamp(protectedScore, 0, 100);
}

function scoreDependencyCoverage(
  transformerAssets: ComputedTransformerAsset[],
  substationAssets: ComputedSubstationAsset[],
  transformerById: Map<string, ComputedTransformerAsset>,
  substationTransformerMap: Map<string, string[]>
) {
  let coverageScore = 90;

  transformerAssets.forEach((transformer) => {
    const totalCritical =
      transformer.connected_hospitals.length +
      transformer.connected_industries.length +
      transformer.connected_water_systems.length +
      transformer.connected_control_rooms.length;

    if (totalCritical > 0 && transformer.risk_status === "High") {
      coverageScore -= 20;
    }
  });

  return clamp(coverageScore, 0, 100);
}

function maintenancePenalty(risk: string) {
  switch (risk) {
    case "Critical":
      return 15;
    case "Elevated":
      return 8;
    case "Moderate":
      return 4;
    default:
      return 0;
  }
}

function average(numbers: number[], defaultValue: number) {
  if (!numbers.length) {
    return defaultValue;
  }

  return numbers.reduce((sum, n) => sum + n, 0) / numbers.length;
}

function metricsLoadPct(loadKw: number, capacityKva: number) {
  if (!capacityKva || isNaN(capacityKva) || capacityKva <= 0) return 0;
  const loadKva = (loadKw || 0) / DEFAULT_POWER_FACTOR;
  return round2((loadKva / capacityKva) * 100);
}

function deriveSubstationRiskStatus(substation: ComputedSubstationAsset): RiskStatus {
  const loadPct = metricsLoadPct(substation.outgoing_load_kW, substation.nominal_capacity_kva);

  if (loadPct >= substation.critical_loading_threshold_pct || substation.maintenance_risk === "Critical") {
    return "High";
  }

  if (loadPct >= substation.safe_loading_threshold_pct || substation.maintenance_risk === "Elevated" || substation.health_score <= 82) {
    return "Elevated";
  }

  if (loadPct >= 50 || substation.maintenance_risk === "Moderate") {
    return "Medium";
  }

  return "Low";
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function round2(value: number) {
  return Math.round(value * 100) / 100;
}

function round3(value: number) {
  return Math.round(value * 1000) / 1000;
}
