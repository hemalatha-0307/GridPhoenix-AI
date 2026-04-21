"use client";

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { BessPanel } from './bess-panel';
import { PredictiveAnalytics } from './predictive-analytics';
import { OperationalMap } from './operational-map';
import { DecisionCenter } from './decision-center';
import { zapData } from './mock-data'; // We'll create this to ensure the "wow" factor

export function PowerIntelligenceWorkspace() {
  const [data, setData] = useState(zapData);
  const [activeTab, setActiveTab] = useState('dashboard');

  // Simulated live updates
  useEffect(() => {
    const interval = setInterval(() => {
      setData(prev => ({
        ...prev,
        bess: {
          ...prev.bess,
          battery_percentage: Math.min(100, Math.max(0, prev.bess.battery_percentage + (Math.random() > 0.5 ? 0.2 : -0.1))),
          input_power_kw: 240 + Math.random() * 20,
          output_power_kw: 150 + Math.random() * 15,
        }
      }));
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="flex flex-col gap-6 p-6 lg:p-8 animate-in fade-in duration-700">
      {/* Top Section: Operational Map & BESS */}
      <div className="grid grid-cols-1 xl:grid-cols-4 gap-6">
        <div className="xl:col-span-3">
          <OperationalMap nodes={data.nodes} connections={data.connections} power_flow_status={data.systemStatus as any} />
        </div>
        <div className="xl:col-span-1">
          <BessPanel {...data.bess} />
        </div>
      </div>

      {/* Middle Section: Predictions & Decisions */}
      <div className="grid grid-cols-1 xl:grid-cols-4 gap-6">
        <div className="xl:col-span-3">
          <PredictiveAnalytics actualDemand={data.actualDemand} predictedDemand={data.predictedDemand} decisions={data.decisions} />
        </div>
        <div className="xl:col-span-1 h-full">
           <DecisionCenter allocations={data.allocations} confidence={data.rlConfidence} />
        </div>
      </div>
    </div>
  );
}
