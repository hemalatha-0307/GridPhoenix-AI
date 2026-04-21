import { NextResponse } from "next/server";
import { getGridTopologySnapshot } from "@/lib/topology/service";

export async function GET() {
  const snapshot = await getGridTopologySnapshot();
  return NextResponse.json(snapshot);
}
