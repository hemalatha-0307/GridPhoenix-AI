"use client";

import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Brain, Activity, TrendingUp, AlertTriangle, CheckCircle2, AlertOctagon } from 'lucide-react';

interface Decision {
  id: string;
  action: string;
  severity: 'info' | 'warning' | 'critical';
  timestamp: string;
}

interface PredictiveAnalyticsProps {
  actualDemand?: number[];
  predictedDemand?: number[];
  decisions?: Decision[];
}

export function PredictiveAnalytics({
  actualDemand = [],
  predictedDemand = [],
  decisions = []
}: PredictiveAnalyticsProps) {
  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
      {/* Demand Forecast Chart */}
      <div className="xl:col-span-2 bg-slate-900/50 backdrop-blur-xl border border-white/5 rounded-3xl p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center">
              <TrendingUp className="w-5 h-5 text-blue-400" />
            </div>
            <div>
              <h3 className="text-white font-bold text-base">Demand Forecast</h3>
              <p className="text-slate-400 text-xs">LSTM Neural Prediction</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <LegendItem color="bg-blue-500" label="Actual" />
            <LegendItem color="bg-purple-500" label="LSTM" dashed />
          </div>
        </div>
        
        <div className="h-64 w-full bg-slate-800/20 rounded-2xl border border-white/5 p-4 relative overflow-hidden">
            <DemandChart actual={actualDemand} predicted={predictedDemand} />
        </div>
      </div>

      {/* AI Decision Feed */}
      <div className="xl:col-span-1 bg-slate-900/50 backdrop-blur-xl border border-white/5 rounded-3xl p-6 shadow-2xl flex flex-col">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center">
              <Brain className="w-5 h-5 text-purple-400" />
            </div>
            <h3 className="text-white font-bold text-base">AI Decision Feed</h3>
          </div>
          <div className="flex items-center gap-2 px-2 py-1 rounded bg-purple-500/10 border border-purple-500/20">
             <div className="w-1 h-1 rounded-full bg-purple-400 animate-pulse" />
             <span className="text-purple-400 text-[10px] uppercase font-bold">Active</span>
          </div>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto pr-2 max-h-[280px] custom-scrollbar">
          <AnimatePresence mode="popLayout">
            {decisions.map((decision) => (
              <DecisionCard key={decision.id} decision={decision} />
            ))}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

function LegendItem({ color, label, dashed }: { color: string, label: string, dashed?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <div className={`h-1.5 w-3 rounded-full ${color} ${dashed ? 'opacity-50' : ''}`} />
      <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">{label}</span>
    </div>
  );
}

function DecisionCard({ decision }: { decision: Decision }) {
  const styles = {
    info: { border: 'border-emerald-500/20', bg: 'bg-emerald-500/5', icon: CheckCircle2, text: 'text-emerald-400' },
    warning: { border: 'border-amber-500/20', bg: 'bg-amber-500/5', icon: AlertTriangle, text: 'text-amber-400' },
    critical: { border: 'border-red-500/20', bg: 'bg-red-500/5', icon: AlertOctagon, text: 'text-red-400' }
  };
  const config = styles[decision.severity];
  const Icon = config.icon;

  return (
    <motion.div
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      className={`p-3 rounded-xl border ${config.border} ${config.bg} flex items-start gap-3`}
    >
      <Icon size={14} className={`${config.text} mt-0.5 shrink-0`} />
      <div className="flex-1">
        <div className="flex items-center justify-between mb-1">
          <span className={`text-[9px] font-bold uppercase tracking-widest ${config.text}`}>[{decision.severity}]</span>
          <span className="text-[9px] text-slate-500 font-mono">{decision.timestamp}</span>
        </div>
        <p className="text-xs text-slate-300 leading-relaxed font-medium">{decision.action}</p>
      </div>
    </motion.div>
  );
}

function DemandChart({ actual, predicted }: { actual: number[], predicted: number[] }) {
  const CHART_H = 180;
  const CHART_W = 600;
  
  const buildPath = (data: number[]) => {
    if (data.length < 2) return "";
    const maxVal = Math.max(...actual, ...predicted, 1) * 1.2;
    const step = CHART_W / (data.length - 1);
    return data.map((v, i) => {
      const x = i * step;
      const y = CHART_H - (v / maxVal) * CHART_H;
      return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
    }).join(' ');
  };

  return (
    <svg width="100%" height="100%" viewBox={`0 0 ${CHART_W} ${CHART_H}`} preserveAspectRatio="none" className="opacity-90">
      <defs>
         <linearGradient id="actualGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
         </linearGradient>
      </defs>
      {/* Grid Lines */}
      {[0, 0.25, 0.5, 0.75, 1].map((p) => (
        <line key={p} x1="0" y1={CHART_H * p} x2={CHART_W} y2={CHART_H * p} stroke="rgba(255,255,255,0.03)" strokeWidth="1" />
      ))}
      
      <path d={buildPath(predicted)} fill="none" stroke="#8b5cf6" strokeWidth="1.5" strokeDasharray="5 3" />
      <path d={`${buildPath(actual)} L ${CHART_W} ${CHART_H} L 0 ${CHART_H} Z`} fill="url(#actualGrad)" />
      <path d={buildPath(actual)} fill="none" stroke="#3b82f6" strokeWidth="2.5" />
    </svg>
  );
}
