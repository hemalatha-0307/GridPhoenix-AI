"use client";

import { motion } from 'framer-motion';
import { ShieldCheck, Zap, Activity, Info } from 'lucide-react';

interface Allocation {
  locationId: string;
  action: string;
  adjustment: number;
  priority: number;
  reason: string;
}

interface DecisionCenterProps {
  allocations?: Allocation[];
  confidence?: number;
}

export function DecisionCenter({
  allocations = [],
  confidence = 0.92
}: DecisionCenterProps) {
  return (
    <div className="bg-slate-900/50 backdrop-blur-xl border border-white/5 rounded-3xl p-6 shadow-2xl h-full flex flex-col">
       <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
          </div>
          <div>
            <h3 className="text-white font-bold text-base">Autonomic Decisions</h3>
            <p className="text-slate-400 text-xs">RL Optimization Engine</p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider mb-1">Agent Confidence</p>
          <p className="text-xl font-black text-emerald-400">{(confidence * 100).toFixed(1)}%</p>
        </div>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto pr-2 custom-scrollbar">
        {allocations.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center space-y-3 opacity-40">
             <Info size={32} className="text-slate-500" />
             <p className="text-sm text-slate-400 font-medium">Monitoring grid state...<br/>Waiting for optimization trigger.</p>
          </div>
        ) : (
          allocations.map((alloc, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1 }}
              className="bg-white/5 border border-white/5 rounded-2xl p-4 hover:border-emerald-500/20 transition-colors"
            >
               <div className="flex items-center justify-between mb-3">
                 <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-white">{alloc.locationId}</span>
                    <div className="h-1 w-1 rounded-full bg-slate-700" />
                    <span className={`text-[10px] uppercase font-black tracking-widest ${
                      alloc.action === 'SHEDDING' ? 'text-red-400' : 'text-emerald-400'
                    }`}>{alloc.action}</span>
                 </div>
                 <span className={`text-xs font-mono font-bold ${
                    alloc.adjustment < 0 ? 'text-red-400' : 'text-emerald-400'
                 }`}>
                   {alloc.adjustment > 0 ? '+' : ''}{alloc.adjustment}%
                 </span>
               </div>
               <p className="text-xs text-slate-400 font-medium leading-relaxed">{alloc.reason}</p>
               
               <div className="mt-3 pt-3 border-t border-white/5 flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Zap size={10} className="text-slate-500" />
                    <span className="text-[10px] text-slate-500 uppercase font-bold tracking-tight">Priority Level {alloc.priority}</span>
                  </div>
                  <div className="flex gap-1">
                     {Array.from({length: 3}).map((_, j) => (
                       <div key={j} className={`h-1 w-3 rounded-full ${j < alloc.priority ? 'bg-emerald-500' : 'bg-white/5'}`} />
                     ))}
                  </div>
               </div>
            </motion.div>
          ))
        )}
      </div>
    </div>
  );
}
