import { GridNode, gridNodes } from "@/lib/grid-data";

/**
 * MANDATORY MAPPING LAYER
 * Translate between GridPhoenix Topology and Power Intelligence AI Services
 */

export interface MLInput {
  location_id: string;
  location_type: string;
  current_load: number;
  historical_data: Array<{ timestamp: string; load: number }>;
  metadata: {
    capacity: number;
    voltage: number;
    health_score: number;
    surge_risk: string;
    criticality: number;
  };
}

export interface RLSystemState {
  systemLoad: number;
  bessCapacity: number;
  criticalCount: number;
  locations: Array<{
    id: string;
    type: string;
    currentLoad: number;
    predictedLoad: number;
    status: string;
  }>;
}

export interface RLRecommendation {
  locationId: string;
  action: string;
  adjustment: number;
  priority: number;
  reason: string;
}

const CRITICAL_ASSETS = ["BESS", "Power Plant", "Substation", "Transformer", "Hospital"];

/**
 * 1. TOPOLOGY -> ML INPUT MAPPER
 * Extracts strategic assets and prepares them for LSTM prediction
 */
export function mapTopologyToML(nodes: GridNode[]): MLInput[] {
  // Filter for critical assets as per requirement (BESS, PP, SS, TR-04, Hospitals)
  const strategicNodes = nodes.filter(node => 
    node.type === "bess" || 
    node.type === "powerPlant" || 
    node.type === "substation" || 
    (node.type === "transformer" && node.id === "TR-04") ||
    node.type === "hospital"
  );

  return strategicNodes.map(node => ({
    location_id: node.id,
    location_type: node.type,
    current_load: node.metrics.currentLoadKw,
    historical_data: [], // To be populated from MongoDB in backend
    metadata: {
      capacity: node.metrics.capacityKw,
      voltage: node.metrics.voltageKv,
      health_score: node.metrics.healthScore,
      surge_risk: node.metrics.surgeRisk,
      criticality: node.tier === 1 ? 10 : node.tier === 2 ? 7 : 4
    }
  }));
}

/**
 * 2. ML OUTPUT -> RL INPUT MAPPER
 * Aggregates ML predictions into a system state for RL optimization
 */
export function mapMLToRL(mlResults: any[], nodes: GridNode[]): RLSystemState {
  const systemLoad = nodes.reduce((sum, n) => sum + n.metrics.currentLoadKw, 0);
  const bess = nodes.find(n => n.type === "bess");
  const criticalCount = nodes.filter(n => n.status === "critical").length;

  return {
    systemLoad,
    bessCapacity: bess?.metrics.capacityKw || 0,
    criticalCount,
    locations: mlResults.map(res => {
      const node = nodes.find(n => n.id === res.location_id);
      return {
        id: res.location_id,
        type: node?.type || "unknown",
        currentLoad: node?.metrics.currentLoadKw || 0,
        predictedLoad: res.predicted_load,
        status: node?.status || "stable"
      };
    })
  };
}

/**
 * 3. RL OUTPUT -> FRONTEND ACTION MAPPER
 * Translates optimization vectors into human-readable dashboard actions
 */
export function mapRLToUI(rlAllocations: any[]): RLRecommendation[] {
  return rlAllocations.map(alloc => ({
    locationId: alloc.locationId,
    action: alloc.adjustment < 0 ? "SHEDDING" : alloc.adjustment > 0 ? "INJECTION" : "MAINTAIN",
    adjustment: alloc.adjustment,
    priority: alloc.priority,
    reason: alloc.reason
  }));
}
