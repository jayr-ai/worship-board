import { forwardRef } from 'react';
import { withWordBreaks } from '../utils/textBreaks';
import './Pad.css';

export type PadAccent = 'gold' | 'coral' | 'sky' | 'mint' | 'violet' | 'rose';

export const PAD_ACCENTS: PadAccent[] = ['gold', 'coral', 'sky', 'mint', 'violet', 'rose'];

interface PadProps {
  size: number;
  accent: PadAccent;
  label?: string;
  tag?: string;
  duration?: string;
  active?: boolean;
  showProgress?: boolean;
  editing?: boolean;
  /** Edit-mode drag-to-reorder (see Section.tsx): this pad is the one
   * currently being dragged, or the one under the pointer as a drop
   * target. Purely presentational - Section.tsx owns the gesture logic. */
  dragging?: boolean;
  dropTarget?: boolean;
  padId?: string;
  onPointerDown?: (e: React.PointerEvent<HTMLButtonElement>) => void;
  onPointerMove?: (e: React.PointerEvent<HTMLButtonElement>) => void;
  onPointerUp?: (e: React.PointerEvent<HTMLButtonElement>) => void;
  onPointerCancel?: (e: React.PointerEvent<HTMLButtonElement>) => void;
  onPointerLeave?: (e: React.PointerEvent<HTMLButtonElement>) => void;
}

export const Pad = forwardRef<HTMLButtonElement, PadProps>(function Pad(
  {
    size,
    accent,
    label,
    tag,
    duration,
    active = false,
    showProgress = false,
    editing = false,
    dragging = false,
    dropTarget = false,
    padId,
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onPointerCancel,
    onPointerLeave,
  },
  ref,
) {
  const isEmpty = !label;

  return (
    <button
      ref={ref}
      type="button"
      data-pad-id={padId}
      className={`pad pad--${accent} ${isEmpty ? 'pad--empty' : 'pad--assigned'} ${
        active ? 'pad--active' : ''
      } ${dragging ? 'pad--dragging' : ''} ${dropTarget ? 'pad--drop-target' : ''}`}
      style={{ width: size, height: size }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onPointerLeave={onPointerLeave}
    >
      {editing && !dragging && <span className="pad__edit-badge">✎</span>}
      {isEmpty ? (
        <span className="pad__empty-content">
          <span className="pad__plus">+</span>
          <span className="pad__assign-label">Assign</span>
        </span>
      ) : (
        <>
          <span className="pad__title">{withWordBreaks(label!)}</span>
          <span className="pad__footer">
            {tag && <span className="pad__chip">{tag}</span>}
            {duration && <span className="pad__duration">{duration}</span>}
          </span>
          {showProgress && active && <span className="pad__progress" />}
        </>
      )}
    </button>
  );
});
