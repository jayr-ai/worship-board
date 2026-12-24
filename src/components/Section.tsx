import { useRef, useState, type ReactNode } from 'react';
import type { PadAccent } from './Pad';
import { Pad } from './Pad';
import { GlowPad } from './GlowPad';
import { Fader, type FaderAccent } from './Fader';
import type { PadAssignment } from '../types';
import type { GlowSection } from '../audio/glowEngine';
import './Section.css';

interface SectionProps {
  number: number;
  title: string;
  subtitle: string;
  accent: FaderAccent;
  glowSection: GlowSection;
  pads: PadAssignment[];
  activePadIds: Set<string>;
  showProgress?: boolean;
  width: number;
  footer: ReactNode;
  faderValue: number;
  faderDefault: number;
  faderMuted: boolean;
  onPadPointerDown: (padId: string) => void;
  onPadPointerUp?: (padId: string) => void;
  onFaderChange: (value: number) => void;
  onFaderMuteToggle: () => void;
  editMode?: boolean;
  onToggleEdit?: () => void;
  onPadEdit?: (padId: string) => void;
  onSwapPads?: (padIdA: string, padIdB: string) => void;
  formatDuration?: (durationSec: number) => string;
  editLocked?: boolean;
  faderDisabled?: boolean;
}

// How far the pointer has to move (px) before an edit-mode press counts as
// a drag rather than a tap that opens the pad's edit sheet.
const DRAG_THRESHOLD_PX = 8;

interface DragGesture {
  padId: string;
  startX: number;
  startY: number;
  dragging: boolean;
}

export function Section({
  number,
  title,
  subtitle,
  accent,
  glowSection,
  pads,
  activePadIds,
  showProgress,
  width,
  footer,
  faderValue,
  faderDefault,
  faderMuted,
  onPadPointerDown,
  onPadPointerUp,
  onFaderChange,
  onFaderMuteToggle,
  editMode = false,
  onToggleEdit,
  onPadEdit,
  onSwapPads,
  formatDuration,
  editLocked = false,
  faderDisabled = false,
}: SectionProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const gestureRef = useRef<DragGesture | null>(null);
  const [dragPadId, setDragPadId] = useState<string | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);
  const [ghostPos, setGhostPos] = useState<{ x: number; y: number } | null>(null);

  const endGesture = () => {
    gestureRef.current = null;
    setDragPadId(null);
    setDropTargetId(null);
    setGhostPos(null);
  };

  const handlePadPointerDown = (padId: string, e: React.PointerEvent<HTMLButtonElement>) => {
    if (!editMode) {
      onPadPointerDown(padId);
      return;
    }
    gestureRef.current = { padId, startX: e.clientX, startY: e.clientY, dragging: false };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* Some pointer types/edge cases can't be captured - the gesture still
         works via the move/up handlers below, just without capture's
         "keeps tracking even off-element" guarantee. */
    }
  };

  const handlePadPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const g = gestureRef.current;
    if (!g) return;
    const dx = e.clientX - g.startX;
    const dy = e.clientY - g.startY;
    if (!g.dragging && Math.hypot(dx, dy) > DRAG_THRESHOLD_PX) {
      g.dragging = true;
      setDragPadId(g.padId);
    }
    if (g.dragging) {
      const overEl = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-pad-id]');
      const overId = overEl?.getAttribute('data-pad-id') ?? null;
      setDropTargetId(overId && overId !== g.padId ? overId : null);

      // The whole board is CSS-scaled to fit the screen (see Stage.tsx), so
      // raw clientX/Y can't be used directly for a fixed/absolute-positioned
      // ghost - convert into this section's own local (unscaled) pixel
      // space by comparing its measured size against its known logical
      // width (the `width` prop), the same ratio Stage.tsx's own scale is.
      const rect = sectionRef.current?.getBoundingClientRect();
      if (rect) {
        const scale = rect.width / width;
        setGhostPos({ x: (e.clientX - rect.left) / scale, y: (e.clientY - rect.top) / scale });
      }
    }
  };

  const handlePadPointerUp = (padId: string) => {
    if (!editMode) {
      onPadPointerUp?.(padId);
      return;
    }
    const g = gestureRef.current;
    if (g?.dragging) {
      if (dropTargetId) onSwapPads?.(g.padId, dropTargetId);
    } else {
      onPadEdit?.(padId);
    }
    endGesture();
  };

  const draggedPad = dragPadId ? pads.find((p) => p.id === dragPadId) : null;

  return (
    <section
      ref={sectionRef}
      className={`section ${faderMuted ? 'section--muted' : ''}`}
      style={{ width }}
    >
      <header className="section__header">
        <span className={`section__badge section__badge--${accent}`}>{number}</span>
        <div className="section__heading">
          <h2 className={`section__title section__title--${accent}`}>{title}</h2>
          <p className="section__subtitle">{subtitle}</p>
        </div>
        <button
          type="button"
          className={`section__edit ${editMode ? 'section__edit--active' : ''}`}
          onClick={onToggleEdit}
          disabled={editLocked}
        >
          EDIT
        </button>
      </header>

      <div className="section__body">
        <div className="section__left">
          <div className="section__grid">
            {pads.map((pad) => (
              <GlowPad
                key={pad.id}
                glowId={pad.id}
                glowSection={glowSection}
                glowMode={pad.mode}
                size={98}
                accent={(pad.gradient as PadAccent) || accent}
                label={pad.label}
                tag={pad.tag}
                duration={
                  pad.durationSec
                    ? formatDuration
                      ? formatDuration(pad.durationSec)
                      : `${pad.durationSec.toFixed(1)}s`
                    : undefined
                }
                active={activePadIds.has(pad.id)}
                showProgress={showProgress}
                editing={editMode}
                dragging={dragPadId === pad.id}
                dropTarget={dropTargetId === pad.id}
                onPointerDown={(e) => handlePadPointerDown(pad.id, e)}
                onPointerMove={editMode ? handlePadPointerMove : undefined}
                onPointerUp={() => handlePadPointerUp(pad.id)}
                onPointerCancel={editMode ? endGesture : undefined}
                onPointerLeave={!editMode && onPadPointerUp ? () => onPadPointerUp(pad.id) : undefined}
              />
            ))}
          </div>
          <div className="section__footer">{footer}</div>
        </div>

        <Fader
          accent={accent}
          value={faderValue}
          defaultValue={faderDefault}
          muted={faderMuted}
          disabled={faderDisabled}
          onChange={onFaderChange}
          onToggleMute={onFaderMuteToggle}
        />
      </div>

      {draggedPad && ghostPos && (
        <div
          className="section__drag-ghost"
          style={{ left: ghostPos.x, top: ghostPos.y }}
        >
          <Pad
            size={98}
            accent={(draggedPad.gradient as PadAccent) || accent}
            label={draggedPad.label}
            tag={draggedPad.tag}
            duration={
              draggedPad.durationSec
                ? formatDuration
                  ? formatDuration(draggedPad.durationSec)
                  : `${draggedPad.durationSec.toFixed(1)}s`
                : undefined
            }
          />
        </div>
      )}
    </section>
  );
}
