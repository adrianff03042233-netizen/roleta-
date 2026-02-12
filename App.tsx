
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { v4 as uuidv4 } from 'uuid';
import Wheel from './components/Wheel';
import { RouletteOption, RouletteConfig, SpinResult } from './types';
import { playWinSound, initAudio } from './utils/audio';

const INITIAL_OPTIONS: RouletteOption[] = [
  { id: uuidv4(), label: 'Sub de Graça!', color: '#ef4444', weight: 1 },
  { id: uuidv4(), label: 'Escolhe o Jogo', color: '#3b82f6', weight: 1 },
  { id: uuidv4(), label: 'Ban 1 Minuto', color: '#10b981', weight: 1 },
  { id: uuidv4(), label: 'Vip Mensal', color: '#f59e0b', weight: 1 },
  { id: uuidv4(), label: 'Shoutout', color: '#8b5cf6', weight: 1 },
  { id: uuidv4(), label: 'Imita um Pokémon', color: '#ec4899', weight: 1 },
];

const INITIAL_CONFIG: RouletteConfig = {
  title: 'RECOMPENSAS DA LIVE',
  spinDuration: 5,
  spinSpeed: 5,
  enableSound: true,
  shortcutEnabled: true,
  shortcutKey: ' ',
  darkMode: true,
  streamerMode: false,
};

const App: React.FC = () => {
  const [options, setOptions] = useState<RouletteOption[]>(() => {
    try {
      const saved = localStorage.getItem('roulette_options');
      return saved ? JSON.parse(saved) : INITIAL_OPTIONS;
    } catch { return INITIAL_OPTIONS; }
  });

  const [config, setConfig] = useState<RouletteConfig>(() => {
    try {
      const saved = localStorage.getItem('roulette_config');
      return saved ? JSON.parse(saved) : INITIAL_CONFIG;
    } catch { return INITIAL_CONFIG; }
  });

  const [history, setHistory] = useState<SpinResult[]>(() => {
    try {
      const saved = localStorage.getItem('roulette_history');
      return saved ? JSON.parse(saved) : [];
    } catch { return []; }
  });

  const [rotation, setRotation] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [winner, setWinner] = useState<RouletteOption | null>(null);
  const [isSettingKey, setIsSettingKey] = useState(false);
  const [chromaKey, setChromaKey] = useState<'transparent' | 'green' | 'magenta'>('transparent');

  const requestRef = useRef<number>(0);
  const startTimeRef = useRef<number>(0);
  const currentRotationRef = useRef(0);

  useEffect(() => {
    localStorage.setItem('roulette_options', JSON.stringify(options));
    localStorage.setItem('roulette_config', JSON.stringify(config));
    localStorage.setItem('roulette_history', JSON.stringify(history));
    
    if (config.darkMode && !config.streamerMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [options, config, history]);

  useEffect(() => {
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, []);

  const spin = useCallback(() => {
    if (isSpinning || options.length < 2) return;
    
    // Resume audio context on user interaction
    initAudio();

    setIsSpinning(true);
    setWinner(null);
    startTimeRef.current = performance.now();

    const totalWeight = options.reduce((sum, opt) => sum + opt.weight, 0);
    const randomValue = Math.random() * totalWeight;
    
    let cumulativeWeight = 0;
    let winnerIdx = 0;
    for (let i = 0; i < options.length; i++) {
      cumulativeWeight += options[i].weight;
      if (randomValue <= cumulativeWeight) {
        winnerIdx = i;
        break;
      }
    }

    const winnerOption = options[winnerIdx];
    let winnerStartWeight = 0;
    for (let i = 0; i < winnerIdx; i++) winnerStartWeight += options[i].weight;
    const winnerEndWeight = winnerStartWeight + winnerOption.weight;
    const sliceMidDeg = ((winnerStartWeight + winnerEndWeight) / 2 / totalWeight) * 360;

    const baseRotation = 360 * config.spinSpeed * config.spinDuration;
    const targetRotationMod = (270 - sliceMidDeg + 720) % 360;
    const currentRotationMod = currentRotationRef.current % 360;
    
    let diff = targetRotationMod - currentRotationMod;
    if (diff <= 0) diff += 360;
    
    const totalRotationGoal = currentRotationRef.current + baseRotation + diff;

    const animate = (time: number) => {
      if (!startTimeRef.current) return;
      const elapsed = (time - startTimeRef.current) / 1000;
      const progress = Math.min(elapsed / config.spinDuration, 1);
      
      const easeOut = (t: number) => 1 - Math.pow(1 - t, 4);
      const current = currentRotationRef.current + (totalRotationGoal - currentRotationRef.current) * easeOut(progress);
      
      setRotation(current);

      if (progress < 1) {
        requestRef.current = requestAnimationFrame(animate);
      } else {
        currentRotationRef.current = totalRotationGoal;
        setRotation(totalRotationGoal);
        setIsSpinning(false);
        setWinner(winnerOption);
        setHistory(prev => [{ id: uuidv4(), optionLabel: winnerOption.label, timestamp: Date.now() }, ...prev].slice(0, 15));
        if (config.enableSound) playWinSound();
      }
    };

    requestRef.current = requestAnimationFrame(animate);
  }, [isSpinning, options, config]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && e.key.toLowerCase() === 's') {
        setConfig(prev => ({ ...prev, streamerMode: !prev.streamerMode }));
        return;
      }
      if (isSettingKey) {
        e.preventDefault();
        setConfig(prev => ({ ...prev, shortcutKey: e.key }));
        setIsSettingKey(false);
        return;
      }
      if (config.shortcutEnabled && e.key === config.shortcutKey && !isSpinning) {
        if (e.key === ' ') e.preventDefault();
        spin();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [config, isSpinning, isSettingKey, spin]);

  const addOption = () => {
    const colors = ['#ef4444', '#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4'];
    setOptions([...options, { id: uuidv4(), label: `Opção ${options.length + 1}`, color: colors[options.length % colors.length], weight: 1 }]);
  };

  const getBackgroundClass = () => {
    if (!config.streamerMode) return config.darkMode ? 'bg-slate-900' : 'bg-slate-50';
    if (chromaKey === 'green') return 'bg-chroma-green';
    if (chromaKey === 'magenta') return 'bg-chroma-magenta';
    return 'bg-transparent';
  };

  return (
    <div className={`min-h-screen flex flex-col md:flex-row transition-colors duration-300 ${getBackgroundClass()}`}>
      {!config.streamerMode && (
        <div className="w-full md:w-96 p-6 bg-white dark:bg-slate-800 shadow-2xl z-40 overflow-y-auto custom-scrollbar md:h-screen">
          <div className="flex items-center justify-between mb-8">
              <h1 className="text-xl font-black text-slate-800 dark:text-white flex items-center gap-2">
                  <i className="fas fa-dharmachakra text-indigo-600 animate-spin-slow"></i> CONFIGS
              </h1>
              <button onClick={() => setConfig(prev => ({...prev, darkMode: !prev.darkMode}))} className="p-2 rounded-xl text-slate-600 dark:text-slate-300">
                  {config.darkMode ? <i className="fas fa-sun"></i> : <i className="fas fa-moon"></i>}
              </button>
          </div>
          <div className="space-y-6">
            <button onClick={() => setConfig(prev => ({...prev, streamerMode: true}))} className="w-full py-3 bg-indigo-600 text-white font-black rounded-xl shadow-lg">MODO STREAMER (ALT+S)</button>
            <section>
              <label className="text-xs font-bold text-slate-400 uppercase mb-2 block">Título</label>
              <input type="text" value={config.title} onChange={(e) => setConfig({ ...config, title: e.target.value })} className="w-full px-4 py-3 rounded-xl border dark:bg-slate-900 dark:text-white" />
            </section>
            <section className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold text-slate-400 uppercase mb-2 block">Segundos</label>
                <input type="number" value={config.spinDuration} onChange={(e) => setConfig({ ...config, spinDuration: Number(e.target.value) })} className="w-full px-4 py-3 rounded-xl border dark:bg-slate-900 dark:text-white" />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-400 uppercase mb-2 block">Voltas</label>
                <input type="number" value={config.spinSpeed} onChange={(e) => setConfig({ ...config, spinSpeed: Number(e.target.value) })} className="w-full px-4 py-3 rounded-xl border dark:bg-slate-900 dark:text-white" />
              </div>
            </section>
            <section>
              <div className="flex items-center justify-between mb-4"><h3 className="font-black dark:text-white">ITENS</h3><button onClick={addOption} className="text-indigo-600 font-bold">+ ADICIONAR</button></div>
              <div className="space-y-2 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                {options.map((opt) => (
                  <div key={opt.id} className="p-3 bg-slate-50 dark:bg-slate-900/50 rounded-xl border dark:border-slate-700">
                    <div className="flex items-center gap-2 mb-2">
                      <input type="color" value={opt.color} onChange={(e) => setOptions(options.map(o => o.id === opt.id ? {...o, color: e.target.value} : o))} className="w-6 h-6 rounded cursor-pointer" />
                      <input type="text" value={opt.label} onChange={(e) => setOptions(options.map(o => o.id === opt.id ? {...o, label: e.target.value} : o))} className="flex-1 bg-transparent text-xs font-bold dark:text-white" />
                      <button onClick={() => setOptions(options.filter(o => o.id !== opt.id))} className="text-red-500"><i className="fas fa-times"></i></button>
                    </div>
                    <input type="range" min="1" max="10" value={opt.weight} onChange={(e) => setOptions(options.map(o => o.id === opt.id ? {...o, weight: Number(e.target.value)} : o))} className="w-full accent-indigo-600" />
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}

      <main className="flex-1 flex flex-col items-center justify-center relative p-4">
        {config.streamerMode && (
          <div className="absolute top-4 right-4 z-50 flex gap-2">
             <div className="bg-white/10 backdrop-blur-md p-1 rounded-xl flex border border-white/20">
                <button onClick={() => setChromaKey('transparent')} className="w-8 h-8 m-1 text-white"><i className="fas fa-ghost"></i></button>
                <button onClick={() => setChromaKey('green')} className="w-8 h-8 m-1 bg-chroma-green rounded-lg"></button>
                <button onClick={() => setChromaKey('magenta')} className="w-8 h-8 m-1 bg-chroma-magenta rounded-lg"></button>
             </div>
             <button onClick={() => setConfig(prev => ({...prev, streamerMode: false}))} className="bg-white px-4 rounded-xl font-bold">SAIR</button>
          </div>
        )}

        <div className={`transition-all duration-700 flex flex-col items-center ${config.streamerMode ? 'scale-110' : 'scale-100'}`}>
            <h2 className={`font-black text-center mb-8 drop-shadow-lg ${config.streamerMode ? 'text-4xl text-white' : 'text-5xl text-slate-800 dark:text-white'}`}>{config.title}</h2>
            <Wheel options={options} rotation={rotation} isSpinning={isSpinning} />
            <div className="mt-12 text-center pointer-events-none">
              <span className="text-7xl md:text-9xl pokemon-font">nordesta</span>
            </div>
        </div>

        {!config.streamerMode && (
          <div className="mt-12 flex flex-col items-center gap-4">
            <button onClick={spin} disabled={isSpinning || options.length < 2} className={`px-16 py-5 rounded-3xl text-2xl font-black text-white shadow-2xl transition-all active:scale-95 ${isSpinning || options.length < 2 ? 'bg-slate-400' : 'bg-indigo-600 hover:bg-indigo-700'}`}>
                {isSpinning ? 'GIRANDO...' : 'GIRAR!'}
            </button>
          </div>
        )}

        {winner && !isSpinning && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
                <div className="bg-white dark:bg-slate-800 p-12 rounded-[3rem] text-center scale-up border-4 border-indigo-500 max-w-sm w-full mx-4 shadow-2xl">
                    <p className="text-indigo-600 font-black uppercase text-xs mb-3">RESULTADO</p>
                    <h3 className="text-4xl font-black text-slate-800 dark:text-white mb-10">{winner.label}</h3>
                    <button onClick={() => setWinner(null)} className="w-full bg-indigo-600 text-white font-black py-4 rounded-2xl">FECHAR</button>
                </div>
            </div>
        )}
      </main>
    </div>
  );
};

export default App;
