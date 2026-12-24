import { useRef } from 'react';
import './Fader.css';

export type FaderAccent = 'gold' | 'coral' | 'sky' | 'mint';

/** Must match .fader__thumb's height in Fader.css. */
const THUMB_HEIGHT_PX = 52;

interface FaderProps {
  accent: FaderAccent;
  value: number; // 0..1
  defaultValue: number; // 0..1, used on double-tap reset
  muted: boolean;
  disabled?: boolean;
  onChange: (value: number) => void;
  onToggleMute: () => void;
}

export function Fader({
  accent,
  value,
  defaultValue,
  muted,
  disabled = false,
  onChange,
  onToggleMute,
}: FaderProps) {
  const trackRef = useRef<HTMLDivElement>(null);

  const valueFromPointer = (clientY: number) => {
    const track = trackRef.current;
    if (!track) return value;
    const rect = track.getBoundingClientRect();
    const fraction = 1 - (clientY - rect.top) / rect.height;
    return Math.min(1, Math.max(0, fraction));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    try {
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      /* some pointer types/edge cases can't be captured - the drag still
         works via pointermove below, just without capture's "keeps
         tracking even off-element" guarantee */
    }
    onChange(valueFromPointer(e.clientY));
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || e.buttons === 0) return;
    onChange(valueFromPointer(e.clientY));
  };

  const handleDoubleClick = () => !disabled && onChange(defaultValue);

  const percent = Math.round(value * 100);

  return (
    <div className={`fader fader--${accent} ${disabled ? 'fader--disabled' : ''}`}>
      <div className="fader__readout">{percent}%</div>
      <div
        ref={trackRef}
        className="fader__track"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onDoubleClick={handleDoubleClick}
      >
        <div className="fader__fill" style={{ height: `${percent}%` }} />
        <div
          className="fader__thumb"
          style={{ bottom: `calc(${percent}% - ${(percent * THUMB_HEIGHT_PX) / 100}px)` }}
        />
      </div>
      <div className="fader__label">VOL</div>
      <button
        type="button"
        className={`fader__mute ${muted ? 'fader__mute--active' : ''}`}
        onClick={onToggleMute}
        disabled={disabled}
        aria-label="Mute"
      >
        M
      </button>
    </div>
  );
}
