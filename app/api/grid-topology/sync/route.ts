import { NextResponse } from "next/server";
import { syncTopologyGraph } from "@/lib/topology/service";

export async function POST() {
  const synced = await syncTopologyGraph();
  return NextResponse.json({ synced });
}
