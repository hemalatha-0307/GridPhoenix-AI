import { NextResponse } from "next/server";
import { addTopologyAsset } from "@/lib/topology/service";
import type { TopologyMutationPayload } from "@/lib/topology/types";

export async function POST(request: Request) {
  try {
    const payload = (await request.json()) as TopologyMutationPayload;

    if (!payload?.assetType || !payload?.asset) {
      return NextResponse.json({ error: "assetType and asset are required" }, { status: 400 });
    }

    const snapshot = await addTopologyAsset(payload);
    return NextResponse.json(snapshot, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Topology asset mutation failed.";
    const status = /already exists|does not exist/i.test(message) ? 409 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
