import { useEffect, useRef, useState } from 'react';
import Lobby from './components/Lobby';
import StageMap from './components/StageMap';
import Game from './components/Game';
import { CHARS } from './engine/character';
import { STAGES, makeSurvival } from './stages';
import { loadProgress, saveProgress } from './storage';
import { setMuted, sfx } from './audio';
import type { Progress, StageCfg, StageResult } from './types';

const NAMES = ['Petualang Prima', 'Si Faktor Gesit', 'Kapten Saringan', 'Pendekar Bilangan', 'Penjelajah Prima'];
type Surv = { round: number; score: number };

export default function App() {
  const [prog, setProg] = useState<Progress>(loadProgress);
  const [screen, setScreen] = useState<'lobby' | 'map' | 'play'>('lobby');
  const [cfg, setCfg] = useState<StageCfg | null>(null);
  const [runKey, setRunKey] = useState(0);
  const [sv, setSv] = useState<Surv | null>(null);
  const svRef = useRef<Surv | null>(null);
  const setSurv = (v: Surv | null) => { svRef.current = v; setSv(v); };

  useEffect(() => { saveProgress(prog); }, [prog]);
  useEffect(() => { setMuted(prog.muted); }, [prog.muted]);

  const char = CHARS.find((c) => c.id === prog.charId) ?? CHARS[0];
  const toggleMute = () => setProg((p) => ({ ...p, muted: !p.muted }));

  const start = (name: string, charId: string) => {
    sfx('click');
    setProg((p) => ({ ...p, name: name || NAMES[Math.floor(Math.random() * NAMES.length)], charId, played: true }));
    setScreen('map');
  };
  const play = (c: StageCfg) => { sfx('click'); setSurv(null); setCfg(c); setRunKey((k) => k + 1); setScreen('play'); };
  const playSurvive = () => { sfx('click'); setSurv({ round: 1, score: 0 }); setCfg(makeSurvival(1)); setRunKey((k) => k + 1); setScreen('play'); };
  const nextSurv = () => {
    const s = svRef.current ?? { round: 1, score: 0 };
    const n = { round: s.round + 1, score: s.score };
    setSurv(n);
    setCfg(makeSurvival(n.round));
    setRunKey((k) => k + 1);
  };

  const onResult = (c: StageCfg, r: StageResult) => {
    if (c.id === 'survive') {
      const s = svRef.current ?? { round: 1, score: 0 };
      if (r.win) {
        const score = s.score + r.stars * 100 + r.coins * 5 + s.round * 20;
        setSurv({ round: s.round, score });
        setProg((p) => ({ ...p, coins: p.coins + r.coins, bestSurvive: Math.max(p.bestSurvive, score) }));
      } else {
        setProg((p) => ({ ...p, bestSurvive: Math.max(p.bestSurvive, s.score) }));
      }
    } else if (r.win) {
      setProg((p) => ({ ...p, coins: p.coins + r.coins, stars: { ...p.stars, [c.id]: Math.max(p.stars[c.id] ?? 0, r.stars) } }));
    }
  };

  const retry = () => {
    if (cfg?.id === 'survive') playSurvive();
    else setRunKey((k) => k + 1);
  };

  const idx = cfg ? STAGES.findIndex((s) => s.id === cfg.id) : -1;
  const nextStage = idx >= 0 && idx + 1 < STAGES.length ? STAGES[idx + 1] : null;
  const onNext = cfg?.id === 'survive' ? nextSurv : nextStage ? () => play(nextStage) : null;

  return (
    <div className="app">
      {screen === 'lobby' && <Lobby prog={prog} muted={prog.muted} onMute={toggleMute} onStart={start} />}
      {screen === 'map' && (
        <StageMap prog={prog} muted={prog.muted} onMute={toggleMute} onPlay={play} onSurvive={playSurvive} onLobby={() => setScreen('lobby')} />
      )}
      {screen === 'play' && cfg && (
        <Game
          key={runKey}
          cfg={cfg}
          char={char}
          muted={prog.muted}
          onMute={toggleMute}
          onResult={onResult}
          onMap={() => setScreen('map')}
          onLobby={() => setScreen('lobby')}
          onRetry={retry}
          onNext={onNext}
          nextLabel={cfg.id === 'survive' ? `Lanjut ke Ronde ${(sv?.round ?? 1) + 1}` : 'Tahap berikutnya'}
          survival={sv ? { round: sv.round, score: sv.score, best: prog.bestSurvive } : null}
        />
      )}
    </div>
  );
}
