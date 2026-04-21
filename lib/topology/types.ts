export type OperationalStatus = "online" | "standby" | "maintenance" | "offline";
export type PowerStatus = "energized" | "partial" | "offline";
export type RiskStatus = "Low" | "Medium" | "Elevated" | "High";
export type VoltageStability = "Excellent" | "Good" | "Watch" | "Volatile";
export type FaultHistory = "Minimal" | "Low" | "Moderate" | "Elevated";
export type SurgeRisk = "Low" | "Moderate" | "Elevated";
export type MaintenanceRisk = "Low" | "Moderate" | "Elevated" | "Critical";
export type PriorityType = "residential" | "medical-support" | "community-support";

export type TopologyNodeType =
  | "bess"
  | "powerPlant"
  | "substation"
  | "transformer"
  | "house"
  | "hospital"
  | "industry"
  | "waterSystem"
  | "controlRoom";

export interface ZoneMetadata {
  zone_id: string;
  zone_name: string;
  center: [number, number];
  bounds: [[number, number], [number, number]];
  default_zoom: number;
  min_zoom: number;
  max_zoom: number;
}

export interface StreetDefinition {
  street_id: string;
  name: string;
  start: [number, number];
  end: [number, number];
  house_count: number;
}

export interface RawBessAsset {
  node_id: string;
  name: string;
  location: string;
  position: [number, number];
  battery_capacity_kWh: number;
  current_charge_percent: number;
  output_voltage_kV: number;
  output_current_A: number;
  discharge_rate_kW: number;
  backup_duration_h: number;
  operational_status: OperationalStatus;
  health_score: number;
  connected_substations: string[];
}

export interface RawPowerPlantAsset {
  plant_id: string;
  name: string;
  location: string;
  position: [number, number];
  generation_capacity_MW: number;
  active_output_MW: number;
  voltage_level_kV: number;
  frequency_Hz: number;
  load_demand_MW: number;
  operational_status: OperationalStatus;
  restoration_priority: number;
  connected_substations: string[];
}

export interface RawSubstationAsset {
  substation_id: string;
  name: string;
  location: string;
  position: [number, number];
  nominal_capacity_kva: number;
  transformer_count: number;
  voltage_level_kV: number;
  switching_status: "closed" | "open" | "isolated";
  backup_feeder_count: number;
  health_score: number;
  safe_loading_threshold_pct: number;
  critical_loading_threshold_pct: number;
  maintenance_risk: MaintenanceRisk;
}

export interface RawTransformerAsset {
  transformer_id: string;
  name: string;
  location: string;
  position: [number, number];
  capacity_kva: number;
  nominal_voltage_primary_kV: number;
  nominal_voltage_secondary_V: number;
  base_load_kW?: number;
  frequency_Hz: number;
  connected_houses: string[];
  connected_industries: string[];
  connected_hospitals: string[];
  connected_water_systems: string[];
  connected_control_rooms: string[];
  backup_paths: string[];
  health_score: number;
  surge_risk: SurgeRisk;
  voltage_stability: VoltageStability;
  fault_history: FaultHistory;
  maintenance_due_days: number;
  maintenance_risk: MaintenanceRisk;
  safe_loading_threshold_pct: number;
  critical_loading_threshold_pct: number;
  risk_status: RiskStatus;
}

export interface RawHouseAsset {
  house_id: string;
  street_id: string;
  location: string;
  expected_load_kW: number;
  current_consumption_kW: number;
  voltage_requirement_V: number;
  priority_type: PriorityType;
  connected_transformer: string;
  backup_required: boolean;
  power_status: PowerStatus;
}

export interface RawHospitalAsset {
  hospital_id: string;
  name: string;
  location: string;
  position: [number, number];
  critical_load_kW: number;
  backup_required: boolean;
  emergency_priority: number;
  connected_transformer: string;
  current_supply_status: PowerStatus;
}

export interface RawIndustryAsset {
  industry_id: string;
  name: string;
  location: string;
  position: [number, number];
  heavy_load_requirement_kW: number;
  peak_usage_kW: number;
  connected_transformer: string;
  surge_sensitivity: "Low" | "Medium" | "High";
  operational_priority: number;
}

export interface RawWaterSystemAsset {
  node_id: string;
  name: string;
  location: string;
  position: [number, number];
  critical_priority: number;
  backup_required: boolean;
  connected_transformer: string;
  live_status: PowerStatus;
  current_load_kW: number;
}

export interface RawControlRoomAsset {
  node_id: string;
  name: string;
  location: string;
  position: [number, number];
  critical_priority: number;
  backup_required: boolean;
  connected_transformer: string;
  live_status: PowerStatus;
  current_load_kW: number;
}

export interface RawStrategicLine {
  line_id: string;
  source_id: string;
  target_id: string;
  nominal_voltage_kV: number;
  length_km: number;
  line_health_score: number;
  surge_probability: number;
  backup_capable: boolean;
}

export interface RecoveryZoneConfig {
  metadata: ZoneMetadata;
  streets: StreetDefinition[];
  bess: RawBessAsset;
  power_plant: RawPowerPlantAsset;
  substations: RawSubstationAsset[];
  transformers: RawTransformerAsset[];
  hospitals: RawHospitalAsset[];
  industries: RawIndustryAsset[];
  water_systems: RawWaterSystemAsset[];
  control_rooms: RawControlRoomAsset[];
  houses: RawHouseAsset[];
  strategic_lines: RawStrategicLine[];
}

export interface SnapshotNode {
  id: string;
  type: TopologyNodeType;
  name: string;
  zone: string;
  location: string;
  position: [number, number];
  tier: 1 | 2 | 3;
  status: PowerStatus | OperationalStatus;
  criticalTag: string;
  metrics: {
    capacityKva: number;
    currentLoadKw: number;
    voltageKv: number;
    currentAmp: number;
    frequencyHz: number;
    loadPercentage: number;
    healthScore: number;
    voltageStability: VoltageStability;
    surgeRisk: SurgeRisk;
    faultHistory: FaultHistory;
    maintenanceDueDays: number;
    maintenanceRisk?: MaintenanceRisk;
    riskStatus: RiskStatus;
  };
  dependencies: {
    connectedHouses: number;
    connectedIndustries: number;
    connectedHospitals: number;
    connectedWaterSystems: number;
    connectedControlRooms: number;
    backupPaths: string[];
    connectedSubstations: string[];
    connectedTransformer?: string;
  };
  diagnostics: Record<string, string | number | boolean | string[]>;
}

export interface SnapshotEdge {
  id: string;
  sourceId: string;
  targetId: string;
  tier: 1 | 2 | 3;
  lengthKm: number;
  voltageKv: number;
  lineHealthScore: number;
  surgeProbability: number;
  backupCapable: boolean;
  status: "healthy" | "watch" | "risky";
}

export interface RouteCandidate {
  id: string;
  label: string;
  role: "best" | "backup" | "risky";
  nodeIds: string[];
  displayRoute: string;
  loadStressScore: number;
  routeLengthKm: number;
  failureProbability: number;
  backupAvailability: number;
  stabilityScore: number;
  voltageDropPct: number;
  hospitalProtectionScore: number;
  powerPlantContinuityScore: number;
  restorationSpeedScore: number;
  dependencyCoverageScore: number;
  switchingComplexity: number;
  hardRulePassed: boolean;
  rejectionReasons: string[];
  primaryTransformerId: string | null;
  confidenceScore: number;
  reasons: string[];
}

export interface GridTopologySnapshot {
  zone: ZoneMetadata;
  generatedAtUtc: string;
  systemStatus: "Stable" | "Watch";
  averageFrequencyHz: number;
  stripMetrics: Array<{ label: string; value: string }>;
  defaultSelectedNodeId: string;
  highlightedRouteId: string;
  nodes: SnapshotNode[];
  edges: SnapshotEdge[];
  routes: RouteCandidate[];
}

export interface TopologyMutationPayload {
  assetType: "house" | "hospital" | "industry" | "transformer";
  asset: Record<string, unknown>;
}
