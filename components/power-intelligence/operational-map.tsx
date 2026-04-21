"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Zap, GitBranch, ShieldAlert, Activity, CheckCircle2, AlertTriangle, AlertOctagon, Network, BarChart2, MousePointer, X, Battery, Building2, Sun, Circle } from 'lucide-react';

interface Node {
  id: string;
  label: string;
  type: string;
  x: number;
  y: number;
  load: number;
  capacity: number;
  voltage: number;
  status: 'nominal' | 'warning' | 'critical';
  system: string;
}

interface Connection {
  id: string;
  from: string;
  to: string;
  flow: number;
}

interface OperationalMapProps {
  nodes?: Node[];
  connections?: Connection[];
  power_flow_status?: 'nominal' | 'warning' | 'critical';
}

const DEFAULT_NODES: Node[] = [
  { id: 'bess', label: 'BESS Core', type: 'bess', x: 50, y: 50, load: 94, capacity: 100, voltage: 480, status: 'nominal', system: 'Battery Energy Storage' },
  { id: 'sub-a', label: 'Manhattan Sub-A', type: 'substation', x: 15, y: 18, load: 72, capacity: 100, voltage: 13200, status: 'nominal', system: 'HV Substation' },
  { id: 'sub-b', label: 'Brooklyn Sub-B', type: 'substation', x: 85, y: 18, load: 88, capacity: 100, voltage: 13200, status: 'warning', system: 'HV Substation' },
  { id: 'plant-1', label: 'Phoenix Plant', type: 'source', x: 50, y: 12, load: 78, capacity: 500, voltage: 66000, status: 'nominal', system: 'Gas Generation' },
  { id: 'hosp-1', label: 'City Hospital', type: 'load', x: 15, y: 82, load: 61, capacity: 10, voltage: 11000, status: 'nominal', system: 'Life Safety' },
  { id: 'tr-04', label: 'Strategic TR-04', type: 'feeder', x: 85, y: 82, load: 45, capacity: 2, voltage: 415, status: 'nominal', system: 'Civic Transformer' },
];

const DEFAULT_CONNECTIONS: Connection[] = [
  { id: 'c1', from: 'bess', to: 'sub-a', flow: 0.72 },
  { id: 'c2', from: 'bess', to: 'sub-b', flow: 0.88 },
  { id: 'c3', from: 'plant-1', to: 'bess', flow: 0.78 },
  { id: 'c4', from: 'sub-a', to: 'hosp-1', flow: 0.61 },
  { id: 'c5', from: 'sub-b', to: 'tr-04', flow: 0.45 },
];

const NODE_ICONS: Record<string, any> = {
  bess: Battery,
  feeder: Zap,
  load: Building2,
  source: Sun,
  substation: GitBranch,
};

const STATUS_COLORS = {
  nominal: { line: '#10b981', glow: 'rgba(16,185,129,0.5)', bg: 'rgba(16,185,129,0.1)', border: 'rgba(16,185,129,0.3)', text: 'text-emerald-400' },
  warning: { line: '#f59e0b', glow: 'rgba(245,158,11,0.5)', bg: 'rgba(245,158,11,0.1)', border: 'rgba(245,158,11,0.3)', text: 'text-amber-400' },
  critical: { line: '#ef4444', glow: 'rgba(239,68,68,0.5)', bg: 'rgba(239,68,68,0.1)', border: 'rgba(239,68,68,0.3)', text: 'text-red-400' },
};

export function OperationalMap({ 
  nodes = DEFAULT_NODES, 
  connections = DEFAULT_CONNECTIONS, 
  power_flow_status = 'nominal' 
}: OperationalMapProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [selectedNode, setSelectedNode] = useState<Node | null>(null);
  const [svgSize, setSvgSize] = useState({ width: 800, height: 500 });
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setSvgSize({ width: entry.contentRect.width, height: entry.contentRect.height });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const nodeMap = useMemo(() => {
    return nodes.reduce((acc, n) => { acc[n.id] = n; return acc; }, {} as Record<string, Node>);
  }, [nodes]);

  const stats = [
    { label: 'Critical Assets', value: nodes.length, icon: Network },
    { label: 'Network Flows', value: connections.length, icon: Activity },
    { label: 'Avg Health', value: '94%', icon: BarChart2 },
    { label: 'Watch Nodes', value: nodes.filter(n => n.status !== 'nominal').length, icon: ShieldAlert },
  ];

  return (
    <div className="bg-slate-950 border border-white/5 rounded-3xl overflow-hidden flex flex-col h-[700px] shadow-2xl relative">
      <div className="absolute inset-0 pointer-events-none opacity-20" style={{
        backgroundImage: 'radial-gradient(circle at 50% 50%, #3b82f6 0%, transparent 70%)',
      }} />
      
      {/* Header */}
      <div className="px-6 py-4 border-b border-white/5 bg-slate-900/50 backdrop-blur-md flex items-center justify-between z-10">
        <div className="flex items-center gap-3">
          <GitBranch size={16} className="text-blue-400" />
          <span className="text-xs font-bold text-slate-300 uppercase tracking-widest">Operational Intelligence Map</span>
        </div>
        <div className="flex items-center gap-6">
           <StatusLegend label="Nominal" color="bg-emerald-500" />
           <StatusLegend label="Warning" color="bg-amber-500" />
           <StatusLegend label="Critical" color="bg-red-500" />
        </div>
      </div>

      {/* Stats Bar */}
      <div className="grid grid-cols-4 border-b border-white/5 bg-slate-900/20 z-10">
        {stats.map((stat, i) => (
          <div key={i} className="px-6 py-3 border-r border-white/5 last:border-0 flex items-center gap-3">
            <stat.icon size={12} className="text-slate-500" />
            <div>
              <p className="text-[9px] text-slate-500 font-bold uppercase tracking-wider">{stat.label}</p>
              <p className="text-sm font-bold text-white">{stat.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* SVG Canvas */}
      <div ref={containerRef} className="flex-1 relative cursor-crosshair overflow-hidden">
        <svg width="100%" height="100%" viewBox={`0 0 ${svgSize.width} ${svgSize.height}`} className="absolute inset-0">
          {/* Connections */}
          {connections.map((conn) => {
            const from = nodeMap[conn.from];
            const to = nodeMap[conn.to];
            if (!from || !to) return null;
            return (
              <FlowLine 
                key={conn.id} 
                from={from} 
                to={to} 
                flow={conn.flow} 
                width={svgSize.width} 
                height={svgSize.height} 
              />
            );
          })}

          {/* Nodes */}
          {nodes.map((node) => (
            <MapNode 
              key={node.id} 
              node={node} 
              isHovered={hoveredId === node.id}
              isSelected={selectedNode?.id === node.id}
              onClick={() => setSelectedNode(node)}
              onHover={() => setHoveredId(node.id)}
              onLeave={() => setHoveredId(null)}
              width={svgSize.width} 
              height={svgSize.height}
            />
          ))}
        </svg>

        {/* Selected Node Overlay */}
        <AnimatePresence>
          {selectedNode && (
            <motion.div 
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="absolute top-4 right-4 w-72 bg-slate-900/90 backdrop-blur-2xl border border-white/10 rounded-2xl p-5 shadow-2xl z-20"
            >
               <div className="flex items-center justify-between mb-4">
                 <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-lg bg-white/5 border border-white/10`}>
                      {(() => {
                        const Icon = NODE_ICONS[selectedNode.type] || Circle;
                        return <Icon size={16} className="text-blue-400" />;
                      })()}
                    </div>
                    <span className="font-bold text-white">{selectedNode.label}</span>
                 </div>
                 <button onClick={() => setSelectedNode(null)} className="text-slate-500 hover:text-white transition-colors">
                   <X size={16} />
                 </button>
               </div>
               <div className="space-y-2">
                  <DataPoint label="Status" value={selectedNode.status.toUpperCase()} color={STATUS_COLORS[selectedNode.status].text} />
                  <DataPoint label="Load" value={`${selectedNode.load}%`} />
                  <DataPoint label="Voltage" value={`${selectedNode.voltage}V`} />
                  <DataPoint label="System" value={selectedNode.system} />
               </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Footer Instructions */}
      <div className="px-6 py-3 border-t border-white/5 bg-slate-900/50 flex items-center justify-between z-10">
        <div className="flex items-center gap-2 text-slate-500">
          <MousePointer size={12} />
          <span className="text-[10px] font-medium tracking-wide">Interactive Canvas · Click nodes to inspect telemetry</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.8)]" />
          <span className="text-[10px] font-bold text-emerald-500 tracking-widest">LIVE SYNC ACTIVE</span>
        </div>
      </div>
    </div>
  );
}

function StatusLegend({ label, color }: { label: string, color: string }) {
  return (
    <div className="flex items-center gap-2">
      <div className={`w-1.5 h-1.5 rounded-full ${color}`} />
      <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">{label}</span>
    </div>
  );
}

function DataPoint({ label, value, color = "text-white" }: { label: string, value: string, color?: string }) {
  return (
    <div className="flex items-center justify-between py-1.5 border-b border-white/5 last:border-0">
      <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">{label}</span>
      <span className={`text-xs font-bold ${color}`}>{value}</span>
    </div>
  );
}

function FlowLine({ from, to, flow, width, height }: { from: Node, to: Node, flow: number, width: number, height: number }) {
  const x1 = (from.x / 100) * width;
  const y1 = (from.y / 100) * height;
  const x2 = (to.x / 100) * width;
  const y2 = (to.y / 100) * height;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.sqrt(dx * dx + dy * dy);

  return (
    <g>
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="rgba(255,255,255,0.05)" strokeWidth="1" />
      <motion.line
        x1={x1} y1={y1} x2={x2} y2={y2}
        stroke="#10b981"
        strokeWidth="1.5"
        strokeDasharray="4 12"
        strokeOpacity="0.4"
        animate={{ strokeDashoffset: [0, -len] }}
        transition={{ duration: 3 / flow, repeat: Infinity, ease: "linear" }}
      />
    </g>
  );
}

function MapNode({ node, isHovered, isSelected, onClick, onHover, onLeave, width, height }: { 
  node: Node, isHovered: boolean, isSelected: boolean, onClick: () => void, onHover: () => void, onLeave: () => void, width: number, height: number 
}) {
  const cx = (node.x / 100) * width;
  const cy = (node.y / 100) * height;
  const colors = STATUS_COLORS[node.status];
  const Icon = NODE_ICONS[node.type] || Circle;

  return (
    <g 
      className="cursor-pointer" 
      onClick={onClick} 
      onMouseEnter={onHover} 
      onMouseLeave={onLeave}
    >
      <motion.circle
        cx={cx} cy={cy} r={isHovered || isSelected ? 22 : 16}
        fill="rgba(15,23,42,0.8)"
        stroke={colors.line}
        strokeWidth={isHovered || isSelected ? 2.5 : 1.5}
        initial={false}
        animate={{ 
          r: isHovered || isSelected ? 24 : 18,
          strokeWidth: isHovered || isSelected ? 2.5 : 1.5
        }}
        style={{ filter: isHovered || isSelected ? `drop-shadow(0 0 12px ${colors.glow})` : 'none' }}
      />
      <foreignObject x={cx - 10} y={cy - 10} width={20} height={20} className="pointer-events-none">
        <div className="flex items-center justify-center w-5 h-5">
          <Icon size={14} className={colors.text.replace('text-', 'text-')} style={{ color: colors.line }} />
        </div>
      </foreignObject>
      {(isHovered || isSelected) && (
        <motion.text
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          x={cx} y={cy + 35}
          textAnchor="middle"
          className="text-[10px] font-bold fill-white tracking-widest uppercase"
        >
          {node.label}
        </motion.text>
      )}
    </g>
  );
}
