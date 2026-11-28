import { REGIONS, STAGES, SURVIVE_UNLOCK_ID } from '../stages';
import { CHARS } from '../engine/character';
import type { Mode, Progress, StageCfg } from '../types';

interface Props {
  prog: Progress;
  muted: boolean;
  onMute: () => void;
  onPlay: (c: StageCfg) => void;
  onSurvive: () => void;
  onLobby: () => void;
}

const ICON: Record<Mode, string> = { run: '🏃', seal: '🔓', sieve: '🗼' };

export default function StageMap({ prog, muted, onMute, onPlay, onSurvive, onLobby }: Props) {
  const stars = Object.values(prog.stars).reduce((a, b) => a + b, 0);
  const open = (i: number) => i === 0 || (prog.stars[STAGES[i - 1].id] ?? 0) > 0;
  const surviveOpen = (prog.stars[SURVIVE_UNLOCK_ID] ?? 0) > 0;
  const ch = CHARS.find((c) => c.id === prog.charId) ?? CHARS[0];

  return (
    <div className="map">
      <div className="map-top">
        <div>
          <h2>Halo, {prog.name}!</h2>
          <p>Bermain sebagai {ch.name} · ⭐ {stars} · 🪙 {prog.coins}</p>
        </div>
        <div className="row">
          <button className="ghost" onClick={onMute}>{muted ? '🔇' : '🔊'}</button>
          <button className="ghost" onClick={onLobby}>Lobby / Ganti karakter</button>
        </div>
      </div>
      {REGIONS.map((r, ri) => (
        <section key={r.name} className={'region r' + ri}>
          <h3>{r.icon} {r.name}</h3>
          <p>{r.desc}</p>
          <div className="stages">
            {STAGES.map((s, i) => s.region !== ri ? null : (
              <button key={s.id} className="stage" disabled={!open(i)} onClick={() => onPlay(s)}>
                <span className="no">{i + 1}</span>
                <b>{s.title}</b>
                <small>{ICON[s.mode]} {open(i) ? '★'.repeat(prog.stars[s.id] ?? 0) + '☆'.repeat(3 - (prog.stars[s.id] ?? 0)) : '🔒 Terkunci'}</small>
              </button>
            ))}
          </div>
        </section>
      ))}
      <section className="region rs">
        <h3>🌀 Mode Tantangan Acak</h3>
        <p>Ronde acak tanpa akhir yang makin sulit. Rekor: {prog.bestSurvive}</p>
        <button className="big" disabled={!surviveOpen} onClick={onSurvive}>
          {surviveOpen ? 'Mulai bertahan' : '🔒 Selesaikan tahap 3 dulu'}
        </button>
      </section>
    </div>
  );
}
