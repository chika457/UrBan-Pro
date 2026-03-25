/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Activity, 
  Bluetooth, 
  BluetoothConnected, 
  AlertTriangle, 
  ArrowLeft, 
  ArrowRight, 
  Settings, 
  History,
  Play,
  Pause,
  RotateCcw
} from 'lucide-react';

// --- Types ---
type Gear = '1' | '2' | '3' | '4' | '5' | 'R' | 'N';

interface DrivingState {
  gas: number; // 0-100
  brake: number; // 0-100
  steering: number; // -540 to 540 degrees
  gear: Gear;
  signals: { left: boolean; right: boolean };
  rpm: number; // 0-8000 (OBD-II)
  speed: number; // 0-200 (OBD-II)
  isConnected: boolean;
  lastUpdate: number;
}

interface EventLog {
  id: string;
  type: 'info' | 'warning' | 'error';
  message: string;
  timestamp: string;
}

// --- Components ---

const Gauge = ({ value, label, color }: { value: number; label: string; color: string }) => (
  <div className="flex flex-col items-center gap-2">
    <div className="relative w-12 h-48 bg-zinc-900 border border-zinc-800 rounded-lg overflow-hidden">
      <motion.div 
        className={`absolute bottom-0 w-full ${color}`}
        initial={{ height: 0 }}
        animate={{ height: `${value}%` }}
        transition={{ type: 'spring', stiffness: 100, damping: 15 }}
      />
      <div className="absolute inset-0 flex items-end justify-center pb-2">
        <span className="text-[10px] font-mono font-bold text-white mix-blend-difference">
          {Math.round(value)}%
        </span>
      </div>
    </div>
    <span className="text-[10px] uppercase tracking-widest text-zinc-500 font-bold">{label}</span>
  </div>
);

const SteeringWheel = ({ angle }: { angle: number }) => (
  <div className="relative w-64 h-64 flex items-center justify-center">
    <motion.div 
      className="relative w-full h-full"
      animate={{ rotate: angle }}
      transition={{ type: 'spring', stiffness: 50, damping: 20 }}
    >
      {/* Outer Ring */}
      <div className="absolute inset-0 border-[12px] border-zinc-800 rounded-full shadow-[0_0_20px_rgba(0,0,0,0.5)]" />
      {/* Spokes */}
      <div className="absolute top-1/2 left-0 w-full h-4 bg-zinc-800 -translate-y-1/2" />
      <div className="absolute top-1/2 left-1/2 w-4 h-1/2 bg-zinc-800 -translate-x-1/2" />
      {/* Center Cap */}
      <div className="absolute top-1/2 left-1/2 w-16 h-16 bg-zinc-900 border-4 border-zinc-800 rounded-full -translate-x-1/2 -translate-y-1/2 flex items-center justify-center">
        <div className="w-2 h-2 bg-zinc-700 rounded-full" />
      </div>
      {/* Top Marker */}
      <div className="absolute top-0 left-1/2 w-2 h-6 bg-red-600 -translate-x-1/2 rounded-full" />
    </motion.div>
    
    {/* Angle Display */}
    <div className="absolute -bottom-8 flex flex-col items-center">
      <span className="text-2xl font-mono text-white">{Math.round(angle)}°</span>
      <span className="text-[10px] uppercase tracking-widest text-zinc-500 font-bold">Руль</span>
    </div>
  </div>
);

const GearDisplay = ({ gear }: { gear: Gear }) => (
  <div className="flex flex-col items-center gap-4">
    <div className="grid grid-cols-3 gap-2 p-4 bg-zinc-900 border border-zinc-800 rounded-2xl">
      {(['1', '3', '5', '2', '4', 'R'] as Gear[]).map((g) => (
        <div 
          key={g}
          className={`w-12 h-12 flex items-center justify-center rounded-lg border transition-all duration-200 ${
            gear === g 
              ? 'bg-orange-500 border-orange-400 text-black shadow-[0_0_15px_rgba(249,115,22,0.4)]' 
              : 'bg-zinc-950 border-zinc-800 text-zinc-600'
          }`}
        >
          <span className="text-lg font-bold">{g}</span>
        </div>
      ))}
    </div>
    <div className={`px-6 py-2 rounded-full border font-bold tracking-widest uppercase text-xs ${
      gear === 'N' ? 'bg-zinc-800 border-zinc-700 text-white' : 'bg-zinc-950 border-zinc-900 text-zinc-700'
    }`}>
      Нейтраль
    </div>
  </div>
);

const SignalIndicator = ({ active, side }: { active: boolean; side: 'left' | 'right' }) => (
  <motion.div 
    animate={active ? { opacity: [0.2, 1, 0.2] } : { opacity: 0.2 }}
    transition={active ? { repeat: Infinity, duration: 0.6 } : {}}
    className={`p-4 rounded-xl bg-zinc-900 border border-zinc-800 ${active ? 'text-green-500 shadow-[0_0_15px_rgba(34,197,94,0.2)]' : 'text-zinc-700'}`}
  >
    {side === 'left' ? <ArrowLeft size={32} strokeWidth={3} /> : <ArrowRight size={32} strokeWidth={3} />}
  </motion.div>
);

const CircularGauge = ({ value, max, label, unit, color }: { value: number; max: number; label: string; unit: string; color: string }) => {
  const percentage = Math.min(100, (value / max) * 100);
  const radius = 40;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (percentage / 100) * circumference;

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative w-32 h-32 flex items-center justify-center">
        <svg className="w-full h-full -rotate-90">
          <circle cx="64" cy="64" r={radius} fill="transparent" stroke="currentColor" strokeWidth="8" className="text-zinc-900" />
          <motion.circle 
            cx="64" cy="64" r={radius} fill="transparent" stroke={color} strokeWidth="8" 
            strokeDasharray={circumference}
            animate={{ strokeDashoffset }}
            transition={{ type: 'spring', stiffness: 50, damping: 15 }}
            strokeLinecap="round"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xl font-mono font-bold text-white">{Math.round(value)}</span>
          <span className="text-[8px] uppercase tracking-widest text-zinc-500 font-bold">{unit}</span>
        </div>
      </div>
      <span className="text-[10px] uppercase tracking-widest text-zinc-500 font-bold">{label}</span>
    </div>
  );
};

// --- Main App ---

export default function App() {
  const [state, setState] = useState<DrivingState>({
    gas: 0,
    brake: 0,
    steering: 0,
    gear: 'N',
    signals: { left: false, right: false },
    rpm: 800,
    speed: 0,
    isConnected: false,
    lastUpdate: Date.now(),
  });

  const [logs, setLogs] = useState<EventLog[]>([]);
  const [isSimulating, setIsSimulating] = useState(false);

  // Simulation Logic
  useEffect(() => {
    if (!isSimulating) return;

    const interval = setInterval(() => {
      setState(prev => {
        // Simple random walk for simulation
        const newGas = Math.max(0, Math.min(100, prev.gas + (Math.random() - 0.5) * 10));
        const newBrake = Math.random() > 0.98 ? 100 : Math.max(0, prev.brake - 20);
        const newSteering = Math.max(-540, Math.min(540, prev.steering + (Math.random() - 0.5) * 40));
        
        // Random gear changes
        let newGear = prev.gear;
        if (Math.random() > 0.98) {
          const gears: Gear[] = ['1', '2', '3', '4', '5', 'R', 'N'];
          newGear = gears[Math.floor(Math.random() * gears.length)];
        }

        // Simulate RPM based on Gas and Gear
        let targetRpm = 800 + (newGas * 50);
        if (newGear === 'N') targetRpm = 800 + (newGas * 60);
        const newRpm = prev.rpm + (targetRpm - prev.rpm) * 0.1;

        // Simulate Speed based on Gear and RPM
        const gearRatios: Record<Gear, number> = { '1': 0.01, '2': 0.02, '3': 0.035, '4': 0.05, '5': 0.07, 'R': 0.01, 'N': 0 };
        const newSpeed = Math.max(0, newRpm * gearRatios[newGear] - (newBrake * 0.5));

        // Random signals
        const newSignals = { ...prev.signals };
        if (Math.random() > 0.99) newSignals.left = !newSignals.left;
        if (Math.random() > 0.99) newSignals.right = !newSignals.right;

        // Detect Events
        if (newBrake > 80 && prev.brake < 20) {
          addLog('warning', 'Обнаружено резкое торможение');
        }

        if (newRpm > 6500) {
          addLog('error', 'Превышение оборотов двигателя!');
        }

        return {
          ...prev,
          gas: newGas,
          brake: newBrake,
          steering: newSteering,
          gear: newGear,
          signals: newSignals,
          rpm: newRpm,
          speed: newSpeed,
          lastUpdate: Date.now(),
        };
      });
    }, 100);

    return () => clearInterval(interval);
  }, [isSimulating]);

  const addLog = (type: EventLog['type'], message: string) => {
    const newLog: EventLog = {
      id: Math.random().toString(36).substr(2, 9),
      type,
      message,
      timestamp: new Date().toLocaleTimeString(),
    };
    setLogs(prev => [newLog, ...prev].slice(0, 10));
  };

  const toggleConnection = () => {
    setState(prev => ({ ...prev, isConnected: !prev.isConnected }));
    setIsSimulating(!state.isConnected);
    addLog('info', !state.isConnected ? 'Подключено к ESP32' : 'Отключено');
  };

  const resetSession = () => {
    setState(prev => ({
      ...prev,
      gas: 0,
      brake: 0,
      steering: 0,
      gear: 'N',
      signals: { left: false, right: false },
      rpm: 800,
      speed: 0,
    }));
    setLogs([]);
    addLog('info', 'Сессия сброшена');
  };

  return (
    <div className="min-h-screen bg-black text-zinc-300 font-sans selection:bg-orange-500/30">
      {/* Header */}
      <header className="border-b border-zinc-900 bg-zinc-950/50 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-orange-600 rounded-lg flex items-center justify-center">
              <Activity size={20} className="text-white" />
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-tight text-white">UrBan Pro</h1>
              <p className="text-[10px] text-zinc-500 font-mono uppercase tracking-widest">Панель инструктора v1.0</p>
            </div>
          </div>

          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2">
              <div className={`w-2 h-2 rounded-full ${state.isConnected ? 'bg-green-500 animate-pulse' : 'bg-red-500'}`} />
              <span className="text-[10px] font-mono uppercase tracking-widest">
                {state.isConnected ? 'Прямой эфир' : 'Оффлайн'}
              </span>
            </div>
            <button 
              onClick={toggleConnection}
              className={`flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold transition-all ${
                state.isConnected 
                  ? 'bg-zinc-900 text-zinc-400 border border-zinc-800' 
                  : 'bg-orange-600 text-white hover:bg-orange-500 shadow-[0_0_20px_rgba(234,88,12,0.2)]'
              }`}
            >
              {state.isConnected ? <BluetoothConnected size={14} /> : <Bluetooth size={14} />}
              {state.isConnected ? 'Отключить' : 'Подключить авто'}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Column: Pedals & Signals */}
        <div className="lg:col-span-3 flex flex-col gap-6">
          <div className="bg-zinc-950 border border-zinc-900 rounded-3xl p-8 flex justify-around items-center">
            <Gauge value={state.gas} label="Газ" color="bg-orange-500" />
            <Gauge value={state.brake} label="Тормоз" color="bg-red-600" />
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <SignalIndicator active={state.signals.left} side="left" />
            <SignalIndicator active={state.signals.right} side="right" />
          </div>

          <div className="bg-zinc-950 border border-zinc-900 rounded-3xl p-6">
            <div className="flex items-center justify-between mb-4">
              <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">Статус системы</span>
              <Settings size={14} className="text-zinc-600" />
            </div>
            <div className="space-y-3">
              <StatusRow label="Задержка BLE" value="12мс" />
              <StatusRow label="Частота обновл." value="50Гц" />
              <StatusRow label="Батарея" value="84%" />
            </div>
          </div>
        </div>

        {/* Center Column: Steering & Gear */}
        <div className="lg:col-span-6 flex flex-col gap-6">
          <div className="bg-zinc-950 border border-zinc-900 rounded-3xl p-6 flex flex-col items-center justify-center min-h-[500px] relative overflow-hidden">
            {/* Background Grid */}
            <div className="absolute inset-0 opacity-5 pointer-events-none" 
                 style={{ backgroundImage: 'radial-gradient(#fff 1px, transparent 1px)', backgroundSize: '40px 40px' }} />
            
            {/* OBD-II Data Row */}
            <div className="w-full flex justify-around mb-12 z-10">
              <CircularGauge value={state.rpm} max={8000} label="Тахометр" unit="RPM" color="#f97316" />
              <CircularGauge value={state.speed} max={200} label="Спидометр" unit="КМ/Ч" color="#3b82f6" />
            </div>

            <SteeringWheel angle={state.steering} />
            
            <div className="mt-24 w-full flex justify-center z-10">
              <GearDisplay gear={state.gear} />
            </div>
          </div>
        </div>

        {/* Right Column: Event Log & Controls */}
        <div className="lg:col-span-3 flex flex-col gap-6">
          <div className="bg-zinc-950 border border-zinc-900 rounded-3xl p-6 flex-1 flex flex-col">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-2">
                <History size={16} className="text-orange-500" />
                <span className="text-[10px] font-bold uppercase tracking-widest text-white">Журнал событий</span>
              </div>
              <button onClick={() => setLogs([])} className="text-[10px] text-zinc-600 hover:text-zinc-400 uppercase font-bold">Очистить</button>
            </div>
            
            <div className="space-y-4 overflow-y-auto max-h-[400px] pr-2 custom-scrollbar">
              <AnimatePresence initial={false}>
                {logs.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-12 text-zinc-700">
                    <Activity size={32} className="mb-2 opacity-20" />
                    <p className="text-[10px] uppercase tracking-widest">Событий не зафиксировано</p>
                  </div>
                ) : (
                  logs.map((log) => (
                    <motion.div 
                      key={log.id}
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -20 }}
                      className="p-3 bg-zinc-900/50 border border-zinc-800 rounded-xl"
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className={`text-[8px] font-bold uppercase px-1.5 py-0.5 rounded ${
                          log.type === 'warning' ? 'bg-orange-500/10 text-orange-500' : 
                          log.type === 'error' ? 'bg-red-500/10 text-red-500' : 'bg-zinc-800 text-zinc-500'
                        }`}>
                          {log.type === 'warning' ? 'предупреждение' : log.type === 'error' ? 'ошибка' : 'инфо'}
                        </span>
                        <span className="text-[8px] font-mono text-zinc-600">{log.timestamp}</span>
                      </div>
                      <p className="text-xs text-zinc-300 leading-tight">{log.message}</p>
                    </motion.div>
                  ))
                )}
              </AnimatePresence>
            </div>
          </div>

          <div className="bg-zinc-950 border border-zinc-900 rounded-3xl p-6">
            <div className="flex items-center justify-between mb-4">
              <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">Управление сессией</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <ControlButton 
                icon={<Play size={16} />} 
                label="Старт" 
                onClick={() => {
                  setIsSimulating(true);
                  addLog('info', 'Сессия запущена');
                }} 
              />
              <ControlButton 
                icon={<Pause size={16} />} 
                label="Пауза" 
                onClick={() => {
                  setIsSimulating(false);
                  addLog('info', 'Сессия приостановлена');
                }} 
              />
              <ControlButton 
                icon={<RotateCcw size={16} />} 
                label="Сброс" 
                onClick={resetSession}
              />
            </div>
          </div>
        </div>
      </main>

      {/* Footer Meta */}
      <footer className="max-w-7xl mx-auto px-6 py-8 border-t border-zinc-900 flex justify-between items-center text-[10px] font-mono text-zinc-600 uppercase tracking-widest">
        <div>Система: ESP32-WROOM-32E</div>
        <div>Протокол: BLE 5.0 / NimBLE</div>
        <div>Прошивка: v1.0.4-stable</div>
      </footer>
    </div>
  );
}

const StatusRow = ({ label, value }: { label: string; value: string }) => (
  <div className="flex items-center justify-between">
    <span className="text-[10px] text-zinc-600">{label}</span>
    <span className="text-[10px] font-mono text-white">{value}</span>
  </div>
);

const ControlButton = ({ icon, label, onClick }: { icon: React.ReactNode; label: string; onClick?: () => void }) => (
  <button 
    onClick={onClick}
    className="flex flex-col items-center gap-2 p-3 bg-zinc-900 border border-zinc-800 rounded-xl hover:bg-zinc-800 active:scale-95 transition-all group w-full"
  >
    <div className="text-zinc-500 group-hover:text-orange-500 transition-colors">{icon}</div>
    <span className="text-[8px] font-bold uppercase tracking-widest">{label}</span>
  </button>
);
