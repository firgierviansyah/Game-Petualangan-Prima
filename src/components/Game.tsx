import { useEffect, useRef, useState } from 'react';
import { Engine } from '../engine/Engine';
import { REGIONS } from '../stages';
import Joystick from './Joystick';
import type { CharDef, HudState, Mode, StageCfg, StageResult } from '../types';

interface Props {
  cfg: StageCfg;
  char: CharDef;
  muted: boolean;
  onMute: () => void;
  onResult: (cfg: StageCfg, r: StageResult) => void;
  onMap: () => void;
  onLobby: () => void;
  onRetry: () => void;
  onNext: (() => void) | null;
  nextLabel: string;
  survival: { round: number; score: number; best: number } | null;
}

const TIPS: Record<Mode, { icon: string; name: string; how: string[] }> = {
  run: { icon: '🏃', name: 'Lompat & Lari', how: [
    'Loncati pijakan bernomor sampai portal di ujung.',
    'Pijakan bilangan PRIMA aman dan menyala hijau. Pijakan komposit retak lalu jatuh.',
    'Tekan E di atas pijakan untuk mengecek angkanya. Jatuh? Kamu kembali ke checkpoint.'] },
  seal: { icon: '🔓', name: 'Pemecah Segel', how: [
    'Segel di tengah arena punya sebuah angka. Bagi dengan bola prima sampai sisa 1.',
    'Dekati bola lalu tekan E. Faktor yang sama boleh dipakai berulang.',
    'Bola yang tidak membagi dan sentuhan drone mengurangi nyawa. Lompati drone dengan Spasi.'] },
  sieve: { icon: '🗼', name: 'Penjaga Saringan', how: [
    'Tiap gelombang punya bilangan kunci. Redam angka yang merupakan KELIPATAN kunci itu.',
    'Dekati angka lalu tekan E. Angka yang bukan kelipatan biarkan lewat.',
    'Kelipatan yang menabrak menara mengurangi nyawa. Papan saringan mencoret kelipatan yang selesai.'] },
};

const CONCEPT = [
  'Bilangan prima punya tepat dua faktor: 1 dan dirinya sendiri (2, 3, 5, 7, 11, ...). Angka 1 bukan prima.',
  'Faktorisasi prima menulis bilangan sebagai perkalian prima, misalnya 60 = 2 × 2 × 3 × 5.',
  'Kelipatan p adalah p×1, p×2, p×3, ... Saringan Eratosthenes mencoret kelipatan tiap prima.',
];

const fmt = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

export default function Game(props: Props) {
  const { cfg, char, muted, onMute, onMap, onLobby, onRetry, onNext, nextLabel, survival } = props;
  const host = useRef<HTMLDivElement>(null);
  const eng = useRef<Engine | null>(null);
  const cb = useRef(props.onResult);
  cb.current = props.onResult;
  const tt = useRef(0);
  const [hud, setHud] = useState<HudState | null>(null);
  const [toast, setToast] = useState<{ m: string; k: string; id: number } | null>(null);
  const [phase, setPhase] = useState<'intro' | 'play' | 'pause' | 'help' | 'end'>('intro');
  const [res, setRes] = useState<StageResult | null>(null);
  const tips = TIPS[cfg.mode];

  useEffect(() => {
    let id = 0;
    const e = new Engine(host.current!, cfg, char, {
      onHud: setHud,
      onToast: (m, k) => {
        setToast({ m, k, id: ++id });
        window.clearTimeout(tt.current);
        tt.current = window.setTimeout(() => setToast(null), 3600);
      },
      onEnd: (r) => { setRes(r); setPhase('end'); cb.current(cfg, r); },
    });
    eng.current = e;
    return () => { window.clearTimeout(tt.current); e.dispose(); eng.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { eng.current?.setPaused(phase !== 'play'); }, [phase]);

  useEffect(() => {
    const k = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape' || ev.key.toLowerCase() === 'p') {
        setPhase((p) => (p === 'play' ? 'pause' : p === 'pause' || p === 'help' ? 'play' : p));
      }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);

  const stars = (n: number) => '★'.repeat(n) + '☆'.repeat(3 - n);
  const playing = phase === 'play';

  return (
    <div className={'game r' + cfg.region}>
      <div className="canvas" ref={host} />

      <div className="hud">
        <div className="hud-l">
          <button className="chip" onClick={() => setPhase('pause')} aria-label="Jeda">⏸</button>
          <button className="chip" onClick={() => setPhase('help')} aria-label="Bantuan">❓ Bantuan</button>
        </div>
        <div className="hud-c">
          <b>{survival ? `Ronde ${survival.round}` : cfg.title}</b>
          <span>{hud?.goal}</span>
          {hud?.lines.map((l) => <small key={l}>{l}</small>)}
          <div className="bar"><i style={{ width: `${Math.round((hud?.progress ?? 0) * 100)}%` }} /></div>
        </div>
        <div className="hud-r">
          <div className="stat">
            {hud && hud.maxLives > 0 && Array.from({ length: hud.maxLives }, (_, i) => <span key={i}>{i < hud.lives ? '❤️' : '🖤'}</span>)}
            <span>🪙 {hud?.coins ?? 0}</span>
            <span>⏱ {fmt(hud?.time ?? 0)}</span>
          </div>
          <div className="row">
            <button className="chip" onClick={onMute} aria-label="Suara">{muted ? '🔇' : '🔊'}</button>
            <button className="chip" onClick={() => eng.current?.resetCamera()} aria-label="Reset kamera">📷</button>
          </div>
        </div>
      </div>

      {hud?.sieve && (
        <div className="sieve">
          <div className="sv-t">Papan Saringan · kunci {hud.sieve.key}</div>
          <div className="sv-g">
            {Array.from({ length: hud.sieve.end - hud.sieve.start + 1 }, (_, i) => {
              const n = i + hud.sieve!.start;
              return <span key={n} className={hud.sieve!.crossed[n] ? 'x' : n === hud.sieve!.key ? 'k' : ''}>{n}</span>;
            })}
          </div>
        </div>
      )}

      {toast && <div className={'toast ' + toast.k} key={toast.id}>{toast.m}</div>}

      {playing && (
        <div className="controls">
          <Joystick onMove={(x, y) => eng.current?.setStick(x, y)} />
          <div className="btns">
            <button className="act" onPointerDown={(e) => { e.preventDefault(); eng.current?.pressAction(); }}>E<small>Aksi</small></button>
            <button className="act jump" onPointerDown={(e) => { e.preventDefault(); eng.current?.pressJump(); }}>⤒<small>Lompat</small></button>
          </div>
        </div>
      )}

      {phase === 'intro' && (
        <div className="overlay"><div className="card">
          <small>{REGIONS[cfg.region].icon} {REGIONS[cfg.region].name}</small>
          <h2>{survival ? `Ronde ${survival.round}` : cfg.title}</h2>
          <p>{cfg.intro}</p>
          <ul>{tips.how.map((t) => <li key={t}>{t}</li>)}</ul>
          <p className="keys">WASD / Panah: jalan · Spasi: lompat · E atau klik: aksi · Seret: putar kamera · R: reset kamera</p>
          <button className="big" onClick={() => setPhase('play')}>Mulai!</button>
        </div></div>
      )}

      {phase === 'pause' && (
        <div className="overlay"><div className="card">
          <h2>Permainan dijeda</h2>
          <button className="big" onClick={() => setPhase('play')}>Lanjut main</button>
          <button onClick={() => setPhase('help')}>Bantuan / Panduan</button>
          <button onClick={onRetry}>Ulangi tahap</button>
          <button onClick={onMap}>Peta tahap</button>
          <button onClick={onLobby}>Lobby / Ganti karakter</button>
        </div></div>
      )}

      {phase === 'help' && (
        <div className="overlay"><div className="card">
          <h2>{tips.icon} Panduan: {tips.name}</h2>
          <ul>{tips.how.map((t) => <li key={t}>{t}</li>)}</ul>
          <h4>Ingat konsepnya</h4>
          <ul>{CONCEPT.map((t) => <li key={t}>{t}</li>)}</ul>
          <button className="big" onClick={() => { eng.current?.useHint(); setPhase('play'); }}>💡 Beri aku petunjuk</button>
          <button onClick={() => setPhase('play')}>Lanjut main</button>
          <button onClick={onMap}>Peta tahap</button>
          <button onClick={onLobby}>Lobby / Ganti karakter</button>
        </div></div>
      )}

      {phase === 'end' && res && (
        <div className="overlay"><div className="card">
          <h2>{res.win ? 'Berhasil! 🎉' : 'Belum berhasil'}</h2>
          {res.win && <div className="stars">{stars(res.stars)}</div>}
          <p>{res.note}</p>
          <p>🪙 {res.coins} · ⏱ {fmt(res.time)}</p>
          {survival && <p>Skor: {survival.score} · Rekor: {survival.best}</p>}
          {res.win && onNext && <button className="big" onClick={onNext}>{nextLabel}</button>}
          <button className={res.win && onNext ? '' : 'big'} onClick={onRetry}>{survival && !res.win ? 'Main lagi dari Ronde 1' : 'Ulangi'}</button>
          <button onClick={onMap}>Peta tahap</button>
          <button onClick={onLobby}>Lobby / Ganti karakter</button>
        </div></div>
      )}
    </div>
  );
}
