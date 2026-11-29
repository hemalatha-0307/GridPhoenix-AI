import neo4j, { type Driver } from "neo4j-driver";
import type { GridTopologySnapshot, SnapshotEdge, SnapshotNode } from "@/lib/topology/types";

const NEO4J_URI = process.env.NEO4J_URI;
const NEO4J_USERNAME = process.env.NEO4J_USERNAME;
const NEO4J_PASSWORD = process.env.NEO4J_PASSWORD;
const NEO4J_DATABASE = process.env.NEO4J_DATABASE;

let cachedDriver: Driver | null = null;

function isNeo4jConfigured() {
  return Boolean(NEO4J_URI && NEO4J_USERNAME && NEO4J_PASSWORD);
}

function getDriver() {
  if (!isNeo4jConfigured()) {
    return null;
  }

  if (!cachedDriver) {
    cachedDriver = neo4j.driver(
      NEO4J_URI!,
      neo4j.auth.basic(NEO4J_USERNAME!, NEO4J_PASSWORD!),
      { disableLosslessIntegers: true }
    );
  }

  return cachedDriver;
}

export async function fetchNeo4jStrategicPaths(startId: string, endId: string) {
  const driver = getDriver();

  if (!driver) {
    return null;
  }

  const session = driver.session({ database: NEO4J_DATABASE, defaultAccessMode: neo4j.session.READ });

  try {
    const result = await session.run(
      `
        MATCH p = (start:GridNode {id: $startId})-[:CONNECTED_TO*1..6]-(finish:GridNode {id: $endId})
        WHERE ALL(n IN nodes(p) WHERE n.type IN ['bess', 'substation', 'transformer', 'powerPlant'])
          AND ANY(n IN nodes(p) WHERE n.type = 'transformer')
          AND ALL(n IN nodes(p) WHERE single(m IN nodes(p) WHERE m.id = n.id))
        WITH DISTINCT [n IN nodes(p) | n.id] AS nodeIds
        RETURN nodeIds
        LIMIT 12
      `,
      { startId, endId }
    );

    return result.records.map((record) => record.get("nodeIds") as string[]);
  } finally {
    await session.close();
  }
}

export async function syncSnapshotToNeo4j(snapshot: GridTopologySnapshot) {
  const driver = getDriver();

  if (!driver) {
    return false;
  }

  const session = driver.session({ database: NEO4J_DATABASE, defaultAccessMode: neo4j.session.WRITE });

  try {
    await session.run(`
      CREATE CONSTRAINT grid_node_id IF NOT EXISTS
      FOR (n:GridNode)
      REQUIRE n.id IS UNIQUE
    `);

    await session.executeWrite(async (tx) => {
      for (const node of snapshot.nodes) {
        await tx.run(buildNodeMergeStatement(), buildNodeParameters(node));
      }

      for (const edge of snapshot.edges) {
        await tx.run(buildEdgeMergeStatement(), buildEdgeParameters(edge));
      }
    });

    return true;
  } finally {
    await session.close();
  }
}

function buildNodeMergeStatement() {
  return `
    MERGE (n:GridNode {id: $id})
    SET n.type = $type,
        n.name = $name,
        n.zone = $zone,
        n.location = $location,
        n.lat = $lat,
        n.lng = $lng,
        n.tier = $tier,
        n.status = $status,
        n.criticalTag = $criticalTag,
        n.capacityKva = $capacityKva,
        n.currentLoadKw = $currentLoadKw,
        n.voltageKv = $voltageKv,
        n.currentAmp = $currentAmp,
        n.frequencyHz = $frequencyHz,
        n.loadPercentage = $loadPercentage,
        n.healthScore = $healthScore,
        n.voltageStability = $voltageStability,
        n.surgeRisk = $surgeRisk,
        n.faultHistory = $faultHistory,
        n.maintenanceDueDays = $maintenanceDueDays,
        n.riskStatus = $riskStatus,
        n.connectedHouses = $connectedHouses,
        n.connectedIndustries = $connectedIndustries,
        n.connectedHospitals = $connectedHospitals,
        n.connectedWaterSystems = $connectedWaterSystems,
        n.connectedControlRooms = $connectedControlRooms,
        n.backupPaths = $backupPaths,
        n.connectedSubstations = $connectedSubstations,
        n.connectedTransformer = $connectedTransformer
  `;
}

function buildNodeParameters(node: SnapshotNode) {
  return {
    id: node.id,
    type: node.type,
    name: node.name,
    zone: node.zone,
    location: node.location,
    lat: node.position[0],
    lng: node.position[1],
    tier: node.tier,
    status: node.status,
    criticalTag: node.criticalTag,
    capacityKva: node.metrics.capacityKva,
    currentLoadKw: node.metrics.currentLoadKw,
    voltageKv: node.metrics.voltageKv,
    currentAmp: node.metrics.currentAmp,
    frequencyHz: node.metrics.frequencyHz,
    loadPercentage: node.metrics.loadPercentage,
    healthScore: node.metrics.healthScore,
    voltageStability: node.metrics.voltageStability,
    surgeRisk: node.metrics.surgeRisk,
    faultHistory: node.metrics.faultHistory,
    maintenanceDueDays: node.metrics.maintenanceDueDays,
    riskStatus: node.metrics.riskStatus,
    connectedHouses: node.dependencies.connectedHouses,
    connectedIndustries: node.dependencies.connectedIndustries,
    connectedHospitals: node.dependencies.connectedHospitals,
    connectedWaterSystems: node.dependencies.connectedWaterSystems,
    connectedControlRooms: node.dependencies.connectedControlRooms,
    backupPaths: node.dependencies.backupPaths,
    connectedSubstations: node.dependencies.connectedSubstations,
    connectedTransformer: node.dependencies.connectedTransformer ?? null
  };
}

function buildEdgeMergeStatement() {
  return `
    MATCH (a:GridNode {id: $sourceId}), (b:GridNode {id: $targetId})
    MERGE (a)-[r:CONNECTED_TO {id: $id}]->(b)
    SET r.tier = $tier,
        r.lengthKm = $lengthKm,
        r.voltageKv = $voltageKv,
        r.lineHealthScore = $lineHealthScore,
        r.surgeProbability = $surgeProbability,
        r.backupCapable = $backupCapable,
        r.status = $status
  `;
}

function buildEdgeParameters(edge: SnapshotEdge) {
  return {
    id: edge.id,
    sourceId: edge.sourceId,
    targetId: edge.targetId,
    tier: edge.tier,
    lengthKm: edge.lengthKm,
    voltageKv: edge.voltageKv,
    lineHealthScore: edge.lineHealthScore,
    surgeProbability: edge.surgeProbability,
    backupCapable: edge.backupCapable,
    status: edge.status
  };
}
