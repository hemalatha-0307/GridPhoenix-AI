import { GridMapWorkspace } from "@/components/grid-map-workspace";
import { getGridTopologySnapshot } from "@/lib/topology/service";

export const dynamic = "force-dynamic";

export default async function GridTopologyPage() {
  const snapshot = await getGridTopologySnapshot();
  return <GridMapWorkspace initialSnapshot={snapshot} />;
}
