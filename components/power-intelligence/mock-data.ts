export const zapData = {
  systemStatus: 'nominal',
  rlConfidence: 0.94,
  bess: {
    battery_percentage: 83.4,
    charging_status: 'charging' as const,
    input_power_kw: 247.3,
    output_power_kw: 152.8,
    health: 96,
    temperature: 33.4,
    cycles: 534,
    efficiency: 97.1
  },
  actualDemand: [42, 45, 48, 52, 55, 58, 62, 65, 68, 72, 70, 68, 65, 62, 60, 58, 62, 65, 68, 72, 75, 78, 82, 85],
  predictedDemand: [44, 46, 49, 54, 57, 60, 64, 67, 70, 74, 72, 70, 67, 64, 62, 60, 64, 67, 70, 74, 77, 80, 84, 87],
  decisions: [
    { id: 'd1', action: 'Rerouting load from Feeder B to Feeder A — threshold exceeded', severity: 'warning' as const, timestamp: '10:04:12 AM' },
    { id: 'd2', action: 'Solar surplus detected — charging BESS Core at 247kW', severity: 'info' as const, timestamp: '10:02:45 AM' },
    { id: 'd3', action: 'Predictive load shedding activated for Industrial Zone C', severity: 'critical' as const, timestamp: '10:00:12 AM' },
    { id: 'd4', action: 'AI model retrained — LSTM accuracy improved to 97.3%', severity: 'info' as const, timestamp: '09:58:33 AM' },
  ],
  allocations: [
    { locationId: 'TR-04', action: 'SHEDDING', adjustment: -12.4, priority: 3, reason: 'Critical overload detected, reducing non-essential civic load' },
    { locationId: 'SS-01', action: 'INJECTION', adjustment: 8.5, priority: 2, reason: 'Optimizing substation output to support BESS charging' },
    { locationId: 'HOSP-01', action: 'MAINTAIN', adjustment: 0, priority: 3, reason: 'Critical life safety protection active, ensuring 100% supply' }
  ],
  nodes: [
    { id: 'bess', label: 'BESS Core', type: 'bess', x: 50, y: 56, load: 94, capacity: 100, voltage: 480, status: 'nominal' as const, system: 'Battery Energy Storage' },
    { id: 'plant-1', label: 'Phoenix Plant', type: 'source', x: 20, y: 15, load: 78, capacity: 500, voltage: 66000, status: 'nominal' as const, system: 'Gas Generation' },
    { id: 'sub-a', label: 'Manhattan Sub-A', type: 'substation', x: 35, y: 40, load: 72, capacity: 100, voltage: 13200, status: 'nominal' as const, system: 'HV Substation' },
    { id: 'sub-b', label: 'Brooklyn Sub-B', type: 'substation', x: 65, y: 40, load: 88, capacity: 100, voltage: 13200, status: 'warning' as const, system: 'HV Substation' },
    { id: 'hosp-1', label: 'City Hospital', type: 'load', x: 25, y: 75, load: 61, capacity: 10, voltage: 11000, status: 'nominal' as const, system: 'Life Safety' },
    { id: 'tr-04', label: 'Strategic TR-04', type: 'feeder', x: 75, y: 75, load: 45, capacity: 2, voltage: 415, status: 'nominal' as const, system: 'Civic Transformer' },
  ],
  connections: [
    { id: 'c1', from: 'plant-1', to: 'sub-a', flow: 0.78 },
    { id: 'c2', from: 'sub-a', to: 'bess', flow: 0.72 },
    { id: 'c3', from: 'sub-b', to: 'bess', flow: 0.88 },
    { id: 'c4', from: 'bess', to: 'hosp-1', flow: 0.61 },
    { id: 'c5', from: 'bess', to: 'tr-04', flow: 0.45 },
  ]
};
