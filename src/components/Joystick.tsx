import { useRef, useState } from 'react';
import type { PointerEvent } from 'react';

export default function Joystick({ onMove }: { onMove: (x: number, y: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const id = useRef<number | null>(null);
  const [k, setK] = useState({ x: 0, y: 0 });

  const upd = (e: PointerEvent<HTMLDivElement>) => {
    const r = ref.current!.getBoundingClientRect();
    let dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
    let dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
    const l = Math.hypot(dx, dy);
    if (l > 1) { dx /= l; dy /= l; }
    setK({ x: dx, y: dy });
    onMove(dx, -dy);
  };
  const end = () => { id.current = null; setK({ x: 0, y: 0 }); onMove(0, 0); };

  return (
    <div
      className="joy"
      ref={ref}
      onPointerDown={(e) => { id.current = e.pointerId; e.currentTarget.setPointerCapture(e.pointerId); upd(e); }}
      onPointerMove={(e) => { if (id.current === e.pointerId) upd(e); }}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <div className="knob" style={{ transform: `translate(${k.x * 34}px, ${k.y * 34}px)` }} />
    </div>
  );
}
