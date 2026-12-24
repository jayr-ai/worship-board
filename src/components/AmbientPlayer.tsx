import { useEffect, useMemo, useRef, useState } from 'react';
import type { LibraryFolder, LibraryItem } from '../storage/db';
import { Fader } from './Fader';
import { FolderChips } from './FolderChips';
import './AmbientPlayer.css';

interface AmbientPlayerProps {
  songs: LibraryItem[];
  folders: LibraryFolder[];
  selectedFolderId: string | null;
  activeSongId: string | null;
  playing: boolean;
  looping: boolean;
  shuffle: boolean;
  faderValue: number;
  faderDefault: number;
  faderMuted: boolean;
  faderDisabled?: boolean;
  locked?: boolean;
  formatDuration: (durationSec: number) => string;
  /** Polled on an interval rather than passed as reactive state, so the
   * playhead moving doesn't re-render this component ~5x/sec - same
   * DOM-write-not-setState approach glowEngine uses for its rAF loop. */
  getProgress: () => { currentSec: number; durationSec: number } | null;
  onSeek: (sec: number) => void;
  onSelectFolder: (folderId: string | null) => void;
  onCreateFolder: (name: string) => void;
  onDeleteFolder: (folderId: string) => void;
  onSelectSong: (id: string) => void;
  onPlayPause: () => void;
  onNext: () => void;
  onPrevious: () => void;
  onToggleLoop: () => void;
  onToggleShuffle: () => void;
  onFaderChange: (value: number) => void;
  onFaderMuteToggle: () => void;
  onOpenLibrary: () => void;
}

function formatClock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function AmbientPlayer({
  songs,
  folders,
  selectedFolderId,
  activeSongId,
  playing,
  looping,
  shuffle,
  faderValue,
  faderDefault,
  faderMuted,
  faderDisabled = false,
  locked = false,
  formatDuration,
  getProgress,
  onSeek,
  onSelectFolder,
  onCreateFolder,
  onDeleteFolder,
  onSelectSong,
  onPlayPause,
  onNext,
  onPrevious,
  onToggleLoop,
  onToggleShuffle,
  onFaderChange,
  onFaderMuteToggle,
  onOpenLibrary,
}: AmbientPlayerProps) {
  const [query, setQuery] = useState('');
  const seekTrackRef = useRef<HTMLDivElement>(null);
  const seekFillRef = useRef<HTMLDivElement>(null);
  const seekThumbRef = useRef<HTMLDivElement>(null);
  const elapsedRef = useRef<HTMLSpanElement>(null);
  const durationRef = useRef<HTMLSpanElement>(null);
  const draggingRef = useRef(false);
  // Always holds the latest callback without re-running the polling effect
  // below on every App.tsx re-render (that callback's identity is a fresh
  // arrow function each time).
  const getProgressRef = useRef(getProgress);
  getProgressRef.current = getProgress;

  const selectedFolder = folders.find((f) => f.id === selectedFolderId) ?? null;
  const activeSong = songs.find((s) => s.id === activeSongId) ?? null;

  const filteredSongs = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return songs;
    return songs.filter((song) => song.label.toLowerCase().includes(q));
  }, [songs, query]);

  // Writes straight to the DOM every tick instead of through setState/props,
  // so the seek bar stays smooth without re-rendering the whole player.
  useEffect(() => {
    const tick = () => {
      const fill = seekFillRef.current;
      const thumb = seekThumbRef.current;
      const elapsedEl = elapsedRef.current;
      const durationEl = durationRef.current;
      if (!fill || !thumb || !elapsedEl || !durationEl || draggingRef.current) return;

      const progress = getProgressRef.current();
      if (!progress) {
        fill.style.width = '0%';
        thumb.style.left = '0%';
        elapsedEl.textContent = '0:00';
        durationEl.textContent = '0:00';
        return;
      }
      const percent = Math.min(100, (progress.currentSec / progress.durationSec) * 100);
      fill.style.width = `${percent}%`;
      thumb.style.left = `${percent}%`;
      elapsedEl.textContent = formatClock(progress.currentSec);
      durationEl.textContent = formatClock(progress.durationSec);
    };
    tick();
    const id = window.setInterval(tick, 200);
    return () => window.clearInterval(id);
  }, []);

  const seekFromClientX = (clientX: number) => {
    const track = seekTrackRef.current;
    const progress = getProgressRef.current();
    if (!track || !progress) return;
    const rect = track.getBoundingClientRect();
    const fraction = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const fill = seekFillRef.current;
    const thumb = seekThumbRef.current;
    const elapsedEl = elapsedRef.current;
    if (fill) fill.style.width = `${fraction * 100}%`;
    if (thumb) thumb.style.left = `${fraction * 100}%`;
    if (elapsedEl) elapsedEl.textContent = formatClock(fraction * progress.durationSec);
    onSeek(fraction * progress.durationSec);
  };

  const handleSeekPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!activeSong) return;
    draggingRef.current = true;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* some pointer types/edge cases can't be captured - the drag still
         works via pointermove below, just without capture's "keeps
         tracking even off-element" guarantee */
    }
    seekFromClientX(e.clientX);
  };

  const handleSeekPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current || e.buttons === 0) return;
    seekFromClientX(e.clientX);
  };

  const handleSeekPointerUp = () => {
    draggingRef.current = false;
  };

  return (
    <section className={`ambientplayer ${faderMuted ? 'ambientplayer--muted' : ''}`}>
      <header className="ambientplayer__header">
        <span className="ambientplayer__badge">4</span>
        <div className="ambientplayer__heading">
          <h2 className="ambientplayer__title">Ambient Playlist</h2>
          <p className="ambientplayer__subtitle">Sustained background audio</p>
        </div>
      </header>

      <div className="ambientplayer__body">
        <div className="ambientplayer__left">
          <FolderChips
            folders={folders}
            selectedFolderId={selectedFolderId}
            onSelect={onSelectFolder}
            onCreateFolder={onCreateFolder}
            onDeleteFolder={onDeleteFolder}
            showAll={false}
          />

          <div className="ambientplayer__now-playing">
            <div className={`ambientplayer__art ${playing && activeSong ? 'ambientplayer__art--playing' : ''}`}>
              <svg
                viewBox="0 0 24 24"
                width="20"
                height="20"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="ambientplayer__art-icon"
              >
                <path d="M9 18V5l12-2v13" />
                <circle cx="6" cy="18" r="3" />
                <circle cx="18" cy="16" r="3" />
              </svg>
              <span className="ambientplayer__art-eq" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
            </div>
            <div className="ambientplayer__now-info">
              <div className="ambientplayer__now-title">
                {activeSong?.label ?? (selectedFolder ? 'Nothing playing' : 'No playlist selected')}
              </div>
              <div className="ambientplayer__now-subtitle">{selectedFolder?.name ?? 'Choose a folder below'}</div>
            </div>
          </div>

          <div className="ambientplayer__seek-wrap">
            <div
              ref={seekTrackRef}
              className={`ambientplayer__seek ${!activeSong ? 'ambientplayer__seek--disabled' : ''}`}
              onPointerDown={handleSeekPointerDown}
              onPointerMove={handleSeekPointerMove}
              onPointerUp={handleSeekPointerUp}
              onPointerCancel={handleSeekPointerUp}
            >
              <div className="ambientplayer__seek-fill" ref={seekFillRef} />
              <div className="ambientplayer__seek-thumb" ref={seekThumbRef} />
            </div>
            <div className="ambientplayer__seek-times">
              <span ref={elapsedRef}>0:00</span>
              <span ref={durationRef}>0:00</span>
            </div>
          </div>

          {selectedFolder && songs.length > 0 && (
            <input
              type="text"
              className="ambientplayer__search"
              placeholder="Search this playlist"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          )}

          <div className="ambientplayer__list">
            {!selectedFolder && (
              <div className="ambientplayer__empty">
                <p>Choose or create a folder above to populate this playlist.</p>
                <p className="ambientplayer__empty-hint">
                  Only songs filed in that folder show up here — Song Clips and Sound Effects stay out.
                </p>
              </div>
            )}

            {selectedFolder && songs.length === 0 && (
              <div className="ambientplayer__empty">
                <p>No songs in "{selectedFolder.name}" yet.</p>
                <button type="button" className="ambientplayer__empty-btn" onClick={onOpenLibrary}>
                  Open Library
                </button>
              </div>
            )}

            {selectedFolder && songs.length > 0 && filteredSongs.length === 0 && (
              <div className="ambientplayer__empty">
                <p>No songs match "{query}".</p>
              </div>
            )}

            {selectedFolder &&
              filteredSongs.map((song, idx) => {
                const active = song.id === activeSongId;
                return (
                  <button
                    key={song.id}
                    type="button"
                    className={`ambientplayer__row ${active ? 'ambientplayer__row--active' : ''}`}
                    onClick={() => onSelectSong(song.id)}
                  >
                    <span className="ambientplayer__row-index">
                      {active && playing ? (
                        <span className="ambientplayer__row-eq" aria-hidden="true">
                          <i />
                          <i />
                          <i />
                        </span>
                      ) : active ? (
                        <svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor">
                          <path d="M6 5h4v14H6zM14 5h4v14h-4z" />
                        </svg>
                      ) : (
                        <>
                          <span className="ambientplayer__row-index-num">{idx + 1}</span>
                          <svg
                            className="ambientplayer__row-index-play"
                            viewBox="0 0 24 24"
                            width="12"
                            height="12"
                            fill="currentColor"
                          >
                            <path d="M8 5v14l11-7z" />
                          </svg>
                        </>
                      )}
                    </span>
                    <span className="ambientplayer__row-label">{song.label}</span>
                    <span className="ambientplayer__row-duration">{formatDuration(song.durationSec)}</span>
                  </button>
                );
              })}
          </div>

          <div className="ambientplayer__transport">
            <button
              type="button"
              className={`ambientplayer__icon-btn ${shuffle ? 'ambientplayer__icon-btn--active' : ''}`}
              onClick={onToggleShuffle}
              disabled={locked}
              aria-label="Shuffle"
            >
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M2 5h3.5c1.5 0 2.9.8 3.6 2.1L15 18.5c.7 1.3 2.1 2.1 3.6 2.1H22" />
                <path d="M18 2l4 3-4 3" />
                <path d="M2 19h3.5c1.5 0 2.9-.8 3.6-2.1l.9-1.6" />
                <path d="M18 22l4-3-4-3" />
              </svg>
            </button>
            <button type="button" className="ambientplayer__icon-btn" onClick={onPrevious} disabled={locked} aria-label="Previous">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
                <path d="M16 6h2v12h-2zM14.5 6L6 12l8.5 6z" />
              </svg>
            </button>
            <button
              type="button"
              className="ambientplayer__play"
              onClick={onPlayPause}
              disabled={locked}
              aria-label={playing ? 'Pause' : 'Play'}
            >
              <svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor">
                {playing ? (
                  <path d="M6 5h4v14H6zM14 5h4v14h-4z" />
                ) : (
                  <path d="M8 5v14l11-7z" />
                )}
              </svg>
            </button>
            <button type="button" className="ambientplayer__icon-btn" onClick={onNext} disabled={locked} aria-label="Next">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
                <path d="M6 6h2v12H6zm3.5 6l8.5 6V6z" />
              </svg>
            </button>
            <button
              type="button"
              className={`ambientplayer__icon-btn ${looping ? 'ambientplayer__icon-btn--active' : ''}`}
              onClick={onToggleLoop}
              disabled={locked}
              aria-label="Repeat"
            >
              <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                <path d="M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z" />
              </svg>
            </button>
          </div>
        </div>

        <Fader
          accent="mint"
          value={faderValue}
          defaultValue={faderDefault}
          muted={faderMuted}
          disabled={faderDisabled}
          onChange={onFaderChange}
          onToggleMute={onFaderMuteToggle}
        />
      </div>
    </section>
  );
}
