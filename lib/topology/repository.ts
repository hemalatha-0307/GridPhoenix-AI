import { promises as fs } from "fs";
import path from "path";
import type { GridTopologySnapshot, RecoveryZoneConfig } from "@/lib/topology/types";

const DATA_PATH = path.join(process.cwd(), "data", "topology", "recovery-zone-a.json");
const DERIVED_DATA_PATH = path.join(process.cwd(), "data", "topology", "recovery-zone-a-derived.json");

export async function readRecoveryZoneConfig() {
  const raw = await fs.readFile(DATA_PATH, "utf8");
  return JSON.parse(raw) as RecoveryZoneConfig;
}

export async function writeRecoveryZoneConfig(config: RecoveryZoneConfig) {
  const serialized = `${JSON.stringify(config, null, 2)}\n`;
  await fs.writeFile(DATA_PATH, serialized, "utf8");
}

export async function writeRecoveryZoneDerivedState(snapshot: GridTopologySnapshot) {
  const serialized = `${JSON.stringify(snapshot, null, 2)}\n`;
  await fs.writeFile(DERIVED_DATA_PATH, serialized, "utf8");
}
