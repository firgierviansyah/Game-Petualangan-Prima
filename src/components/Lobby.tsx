import { useEffect, useRef, useState } from 'react';
import { CHARS } from '../engine/character';
import { LobbyScene } from '../engine/lobbyScene';
import { sfx } from '../audio';
import type { Progress } from '../types';

interface Props {
  prog: Progress;
  muted: boolean;
  onMute: () => void;
  onStart: (name: string, charId: string) => void;
}

const hex = (c: number) => '#' + c.toString(16).padStart(6, '0');

export default function Lobby({ prog, muted, onMute, onStart }: Props) {
  const [name, setName] = useState(prog.name);
  const [cid, setCid] = useState(prog.charId);
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<LobbyScene | null>(null);
  const ch = CHARS.find((c) => c.id === cid) ?? CHARS[0];
  const stars = Object.values(prog.stars).reduce((a, b) => a + b, 0);

  useEffect(() => {
    const s = new LobbyScene(host.current!, ch);
    scene.current = s;
    return () => { s.dispose(); scene.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { scene.current?.setChar(ch); }, [ch]);

  return (
    <div className="lobby">
      <header>
        <h1>Petualangan Prima 3D</h1>
        <p>Lompati, pecahkan, dan saring bilangan di tiga wilayah ajaib.</p>
      </header>
      <div className="lobby-main">
        <div className="preview" ref={host}>
          <div className="pv-name">{ch.name}</div>
        </div>
        <div className="panel">
          <label className="field">
            Nama pemain
            <input value={name} maxLength={16} placeholder="Kosongkan untuk nama otomatis" onChange={(e) => setName(e.target.value)} />
          </label>
          <div className="chars">
            {CHARS.map((c) => (
              <button key={c.id} className={'char' + (c.id === cid ? ' on' : '')} onClick={() => { sfx('click'); setCid(c.id); }}>
                <span className="sw" style={{ background: `linear-gradient(135deg, ${hex(c.body)}, ${hex(c.accent)})` }} />
                <b>{c.name}</b>
                <small>{c.desc}</small>
              </button>
            ))}
          </div>
          <button className="big" onClick={() => onStart(name.trim(), cid)}>
            {prog.played ? 'Lanjutkan petualangan' : 'Mulai petualangan'}
          </button>
          <div className="meta">
            <span>⭐ {stars}</span>
            <span>🪙 {prog.coins}</span>
            {prog.bestSurvive > 0 && <span>🏆 Rekor {prog.bestSurvive}</span>}
            <button className="ghost" onClick={onMute}>{muted ? '🔇 Suara mati' : '🔊 Suara hidup'}</button>
          </div>
        </div>
      </div>
    </div>
  );
}
