"use client";

import { useEffect, useMemo } from "react";
import { CircleMarker, MapContainer, Pane, Polyline, TileLayer, Tooltip, ZoomControl, useMap, useMapEvents } from "react-leaflet";
import type { GridTopologySnapshot } from "@/lib/topology/types";

interface GridMapCanvasProps {
  snapshot: GridTopologySnapshot;
  selectedNodeId: string | null;
  highlightedRouteId: string;
  resetSignal: number;
  zoom: number;
  onSelectNode: (nodeId: string) => void;
  onZoomChange: (zoom: number) => void;
}

const TYPE_COLOR = {
  bess: "#2563eb",
  powerPlant: "#0f766e",
  substation: "#1d4ed8",
  transformer: "#0ea5e9",
  hospital: "#dc2626",
  industry: "#7c3aed",
  waterSystem: "#0891b2",
  controlRoom: "#475569",
  house: "#94a3b8"
} as const;

const TYPE_RADIUS = {
  bess: 11,
  powerPlant: 10,
  substation: 8,
  transformer: 6.1,
  hospital: 6.3,
  industry: 6.2,
  waterSystem: 6,
  controlRoom: 5.5,
  house: 2.8
} as const;

export function GridMapCanvas({
  snapshot,
  selectedNodeId,
  highlightedRouteId,
  resetSignal,
  zoom,
  onSelectNode,
  onZoomChange
}: GridMapCanvasProps) {
  const visibleTier = getVisibleTier(zoom);
  const visibleNodes = useMemo(() => snapshot.nodes.filter((node) => node.tier <= visibleTier), [snapshot.nodes, visibleTier]);
  const visibleNodeIds = useMemo(() => new Set(visibleNodes.map((node) => node.id)), [visibleNodes]);
  const visibleEdges = useMemo(
    () =>
      snapshot.edges.filter(
        (edge) => edge.tier <= visibleTier && visibleNodeIds.has(edge.sourceId) && visibleNodeIds.has(edge.targetId)
      ),
    [snapshot.edges, visibleNodeIds, visibleTier]
  );
  const routeLines = useMemo(
    () =>
      snapshot.routes.map((route) => ({
        ...route,
        positions: route.nodeIds
          .map((nodeId) => snapshot.nodes.find((node) => node.id === nodeId)?.position)
          .filter((position): position is [number, number] => Boolean(position))
      })),
    [snapshot.nodes, snapshot.routes]
  );

  return (
    <MapContainer
      center={snapshot.zone.center}
      zoom={snapshot.zone.default_zoom}
      minZoom={snapshot.zone.min_zoom}
      maxZoom={snapshot.zone.max_zoom}
      maxBounds={snapshot.zone.bounds}
      maxBoundsViscosity={1}
      zoomControl={false}
      className="h-full min-h-[680px] rounded-[30px]"
      preferCanvas
    >
      <MapViewportSync snapshot={snapshot} resetSignal={resetSignal} onZoomChange={onZoomChange} />
      <ZoomControl position="bottomright" />

      <TileLayer
        attribution="&copy; OpenStreetMap contributors"
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        className="grid-map-tiles"
        maxZoom={19}
      />

      <Pane name="network" style={{ zIndex: 340 }}>
        {visibleEdges.map((edge) => {
          const source = snapshot.nodes.find((node) => node.id === edge.sourceId);
          const target = snapshot.nodes.find((node) => node.id === edge.targetId);

          if (!source || !target) {
            return null;
          }

          return (
            <Polyline
              key={edge.id}
              positions={[source.position, target.position]}
              pathOptions={{
                color: edge.status === "risky" ? "#c2410c" : edge.status === "watch" ? "#d97706" : "#7c93b6",
                weight: edge.tier === 1 ? 3 : edge.tier === 2 ? 2 : 1.2,
                opacity: edge.tier === 3 ? 0.22 : edge.tier === 2 ? 0.38 : 0.58,
                lineCap: "round"
              }}
            />
          );
        })}
      </Pane>

      <Pane name="routes" style={{ zIndex: 420 }}>
        {routeLines.map((route) => {
          const isActive = route.id === highlightedRouteId;
          return <Polyline key={route.id} positions={route.positions} pathOptions={getRouteStyle(route.role, isActive)} />;
        })}
      </Pane>

      <Pane name="nodes" style={{ zIndex: 520 }}>
        {visibleNodes.map((node) => {
          const isSelected = node.id === selectedNodeId;
          const color = TYPE_COLOR[node.type];
          const baseRadius = TYPE_RADIUS[node.type];

          return (
            <CircleMarker
              key={node.id}
              center={node.position}
              radius={isSelected ? baseRadius + 2.4 : baseRadius}
              pathOptions={{
                color: isSelected ? "#0f172a" : color,
                fillColor: color,
                fillOpacity: node.type === "house" ? 0.72 : 0.94,
                opacity: isSelected ? 1 : 0.9,
                weight: isSelected ? 2.8 : node.type === "house" ? 0.9 : 1.8
              }}
              eventHandlers={{ click: () => onSelectNode(node.id) }}
            >
              <Tooltip direction="top" offset={[0, -8]} opacity={1} className="!border-0 !bg-transparent !shadow-none">
                <div className="min-w-[190px] rounded-[18px] border border-white/80 bg-[linear-gradient(180deg,rgba(255,255,255,0.96),rgba(239,246,255,0.92))] px-3.5 py-3 shadow-[0_18px_40px_rgba(15,23,42,0.16)] backdrop-blur">
                  <div className="text-sm font-semibold text-slate-950">{node.name}</div>
                  <div className="mt-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-sky-700/70">{formatType(node.type)}</div>
                  <div className="mt-2 space-y-1 text-[11px] text-slate-600">
                    <div>Current Load: {node.metrics.currentLoadKw} kW</div>
                    <div>Voltage: {node.metrics.voltageKv} kV</div>
                    <div>Health: {node.metrics.healthScore}</div>
                    <div>Risk: {node.metrics.riskStatus}</div>
                  </div>
                </div>
              </Tooltip>
            </CircleMarker>
          );
        })}
      </Pane>
    </MapContainer>
  );
}

function MapViewportSync({
  snapshot,
  resetSignal,
  onZoomChange
}: {
  snapshot: GridTopologySnapshot;
  resetSignal: number;
  onZoomChange: (zoom: number) => void;
}) {
  const map = useMap();

  useMapEvents({
    zoomend: (event) => onZoomChange(event.target.getZoom()),
    dragend: () => {
      map.panInsideBounds(snapshot.zone.bounds, { animate: true });
    }
  });

  useEffect(() => {
    map.fitBounds(snapshot.zone.bounds, { padding: [28, 28] });
  }, [map, snapshot.zone.bounds, resetSignal]);

  return null;
}

function getVisibleTier(zoom: number) {
  if (zoom < 16.1) {
    return 1;
  }

  if (zoom < 17.0) {
    return 2;
  }

  return 3;
}

function getRouteStyle(role: string, isActive: boolean) {
  if (role === "best") {
    return {
      color: isActive ? "#10b981" : "#6ee7b7",
      weight: isActive ? 7 : 4.5,
      opacity: isActive ? 0.92 : 0.42,
      lineCap: "round" as const
    };
  }

  if (role === "backup") {
    return {
      color: isActive ? "#0ea5e9" : "#93c5fd",
      weight: isActive ? 6 : 4,
      opacity: isActive ? 0.86 : 0.34,
      lineCap: "round" as const,
      dashArray: "4 8"
    };
  }

  return {
    color: isActive ? "#f97316" : "#fdba74",
    weight: isActive ? 6 : 4,
    opacity: isActive ? 0.88 : 0.34,
    lineCap: "round" as const,
    dashArray: "10 8"
  };
}

function formatType(type: string) {
  switch (type) {
    case "powerPlant":
      return "Power Plant";
    case "waterSystem":
      return "Water System";
    case "controlRoom":
      return "Control Room";
    default:
      return type.charAt(0).toUpperCase() + type.slice(1);
  }
}
