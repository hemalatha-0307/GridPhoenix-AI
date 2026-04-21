"use client";

import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Zap, ArrowDownCircle, ArrowUpCircle, Activity, ShieldCheck, RefreshCw, Thermometer } from 'lucide-react';

interface BessPanelProps {
  battery_percentage?: number;
  charging_status?: 'charging' | 'discharging';
  input_power_kw?: number;
  output_power_kw?: number;
  energy_level_data?: number[];
  health?: number;
  temperature?: number;
  cycles?: number;
  efficiency?: number;
}

export function BessPanel({
  battery_percentage = 83,
  charging_status = 'charging',
  input_power_kw = 247.3,
  output_power_kw = 152.8,
  energy_level_data = [],
  health = 96,
  temperature = 33.4,
  cycles = 534,
  efficiency = 97.1
}: BessPanelProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [displayPercent, setDisplayPercent] = useState(0);

  const clampedPercent = Math.min(100, Math.max(0, battery_percentage));
  const isCharging = charging_status === 'charging';

  const graphData = energy_level_data.length >= 2
    ? energy_level_data
    : Array.from({ length: 24 }, (_, i) => {
        const base = 60 + Math.sin(i * 0.4) * 20;
        return Math.max(10, Math.min(100, base + (Math.random() - 0.5) * 10));
      });

  useEffect(() => {
    let frame: number;
    let current = 0;
    const target = clampedPercent;
    const step = () => {
      current += (target - current) * 0.06;
      setDisplayPercent(Math.round(current));
      if (Math.abs(target - current) > 0.5) {
        frame = requestAnimationFrame(step);
      } else {
        setDisplayPercent(target);
      }
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [clampedPercent]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const W = canvas.width;
    const H = canvas.height;
    const pts = graphData.slice(-24);
    const min = Math.min(...pts);
    const max = Math.max(...pts);
    const range = max - min || 1;

    ctx.clearRect(0, 0, W, H);

    const grad = ctx.createLinearGradient(0, 0, W, 0);
    grad.addColorStop(0, '#10b981');
    grad.addColorStop(1, '#3b82f6');

    const fillGrad = ctx.createLinearGradient(0, 0, 0, H);
    fillGrad.addColorStop(0, 'rgba(16,185,129,0.1)');
    fillGrad.addColorStop(1, 'rgba(16,185,129,0)');

    const xStep = W / (pts.length - 1);
    const getY = (v: number) => H - ((v - min) / range) * (H * 0.8) - (H * 0.1);

    ctx.beginPath();
    pts.forEach((v, i) => {
      const x = i * xStep;
      const y = getY(v);
      if (i === 0) ctx.moveTo(x, y);
      else {
        const px = (i - 1) * xStep;
        const py = getY(pts[i - 1]);
        const cpx = (px + x) / 2;
        ctx.bezierCurveTo(cpx, py, cpx, y, x, y);
      }
    });

    ctx.strokeStyle = grad;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.fillStyle = fillGrad;
    ctx.fill();
  }, [graphData]);

  const radius = 80;
  const circumference = 2 * Math.PI * radius;
  const strokeDash = (clampedPercent / 100) * circumference;

  return (
    <div className="bg-slate-900/50 backdrop-blur-xl border border-white/5 rounded-3xl p-6 shadow-2xl">
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
            <Zap className="w-6 h-6 text-emerald-400" />
          </div>
          <div>
            <h3 className="text-white font-bold text-lg">BESS Core</h3>
            <p className="text-slate-400 text-xs">Battery Optimization Engine</p>
          </div>
        </div>
        <div className="flex flex-col items-end">
          <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20">
            <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-emerald-400 text-[10px] font-bold uppercase tracking-wider">Operational</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Charge Meter */}
        <div className="flex flex-col items-center justify-center p-4">
          <div className="relative w-48 h-48">
            <svg className="w-full h-full -rotate-90 transform" viewBox="0 0 192 192">
              <circle cx="96" cy="96" r={radius} fill="none" stroke="currentColor" className="text-white/5" strokeWidth="12" />
              <motion.circle
                cx="96" cy="96" r={radius} fill="none" stroke="url(#bessGradient)" strokeWidth="12"
                strokeLinecap="round" strokeDasharray={circumference}
                initial={{ strokeDashoffset: circumference }}
                animate={{ strokeDashoffset: circumference - strokeDash }}
                transition={{ duration: 1.5, ease: "easeOut" }}
              />
              <defs>
                <linearGradient id="bessGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#10b981" />
                  <stop offset="100%" stopColor="#3b82f6" />
                </linearGradient>
              </defs>
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-5xl font-black text-white">{displayPercent}%</span>
              <span className="text-slate-400 text-[10px] uppercase tracking-widest mt-1">Charge</span>
            </div>
          </div>
          
          <div className={`mt-6 px-4 py-1.5 rounded-full flex items-center gap-2 border ${
            isCharging ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' : 'bg-blue-500/10 border-blue-500/20 text-blue-400'
          }`}>
            <Zap size={12} />
            <span className="text-xs font-bold uppercase">{isCharging ? 'Charging' : 'Discharging'}</span>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 gap-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-emerald-500/5 border border-emerald-500/10 rounded-2xl p-4">
              <div className="flex items-center gap-2 text-emerald-400 mb-2">
                <ArrowDownCircle size={14} />
                <span className="text-[10px] font-bold uppercase tracking-wider">Input</span>
              </div>
              <div className="text-2xl font-bold text-white">{input_power_kw.toFixed(1)} <span className="text-xs font-normal text-slate-500">kW</span></div>
            </div>
            <div className="bg-blue-500/5 border border-blue-500/10 rounded-2xl p-4">
              <div className="flex items-center gap-2 text-blue-400 mb-2">
                <ArrowUpCircle size={14} />
                <span className="text-[10px] font-bold uppercase tracking-wider">Output</span>
              </div>
              <div className="text-2xl font-bold text-white">{output_power_kw.toFixed(1)} <span className="text-xs font-normal text-slate-500">kW</span></div>
            </div>
          </div>

          <div className="bg-slate-800/50 border border-white/5 rounded-2xl p-4">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2 text-slate-400">
                <Activity size={14} />
                <span className="text-[10px] font-bold uppercase tracking-wider">Energy Flow (24h)</span>
              </div>
              <span className="text-[10px] text-slate-500">Real-time</span>
            </div>
            <div className="h-16 w-full">
              <canvas ref={canvasRef} width={300} height={64} className="w-full h-full" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
             <MetricRow icon={Thermometer} label="Temp" value={`${temperature}°C`} />
             <MetricRow icon={RefreshCw} label="Cycles" value={cycles.toString()} />
             <MetricRow icon={ShieldCheck} label="Health" value={`${health}%`} />
             <MetricRow icon={Activity} label="Efficiency" value={`${efficiency}%`} />
          </div>
        </div>
      </div>
    </div>
  );
}

function MetricRow({ icon: Icon, label, value }: { icon: any, label: string, value: string }) {
  return (
    <div className="bg-white/5 border border-white/5 rounded-xl px-3 py-2 flex items-center justify-between">
      <div className="flex items-center gap-2">
        <Icon size={12} className="text-slate-400" />
        <span className="text-[10px] text-slate-400 uppercase">{label}</span>
      </div>
      <span className="text-xs font-bold text-white">{value}</span>
    </div>
  );
}
