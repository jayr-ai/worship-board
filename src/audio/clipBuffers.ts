// Section 6.2: for clips, only the trimmed region is kept in memory, not the
// full decoded song. The full decode is a short-lived intermediate step.
import { useLibraryStore } from '../store/useLibraryStore';

// Decoding a full song (decodeAudioData) is the slow part - noticeably so on
// iPad Safari for a multi-minute song. It's cached by libraryId (as a
// Promise, so two pads that reference the same song and get tapped moments
// apart share one decode instead of each starting their own), separately
// from the per-pad trimmed buffer below, so every pad built on the same
// song only pays that cost once per session.
const fullBufferCache = new Map<string, Promise<AudioBuffer | null>>();

export async function decodeLibraryItem(
  ctx: AudioContext,
  libraryId: string,
): Promise<AudioBuffer | null> {
  const cached = fullBufferCache.get(libraryId);
  if (cached) return cached;

  const promise = (async () => {
    const item = useLibraryStore.getState().items.find((i) => i.id === libraryId);
    if (!item) return null;
    const arrayBuffer = await item.blob.arrayBuffer();
    try {
      return await ctx.decodeAudioData(arrayBuffer);
    } catch {
      return null;
    }
  })();
  fullBufferCache.set(libraryId, promise);
  const result = await promise;
  if (!result) fullBufferCache.delete(libraryId);
  return result;
}

/** Kicks off (and caches) the full decode for a song ahead of time, so the
 * first real tap of a pad built on it doesn't have to wait for it - used to
 * prewarm every Song Clips pad's song as soon as the audio engine starts. */
export function prewarmLibraryItem(ctx: AudioContext, libraryId: string): void {
  void decodeLibraryItem(ctx, libraryId);
}

export function extractTrimmedBuffer(
  ctx: AudioContext,
  source: AudioBuffer,
  startSec: number,
  endSec: number,
): AudioBuffer {
  const sampleRate = source.sampleRate;
  const startFrame = Math.max(0, Math.floor(startSec * sampleRate));
  const endFrame = Math.min(source.length, Math.floor(endSec * sampleRate));
  const frameCount = Math.max(1, endFrame - startFrame);

  const trimmed = ctx.createBuffer(source.numberOfChannels, frameCount, sampleRate);
  for (let channel = 0; channel < source.numberOfChannels; channel++) {
    const data = source.getChannelData(channel).subarray(startFrame, startFrame + frameCount);
    trimmed.copyToChannel(data, channel);
  }
  return trimmed;
}

const trimmedCache = new Map<string, AudioBuffer>();

function cacheKey(libraryId: string, startSec: number, endSec: number): string {
  return `${libraryId}:${startSec.toFixed(2)}:${endSec.toFixed(2)}`;
}

export async function getTrimmedClipBuffer(
  ctx: AudioContext,
  libraryId: string,
  startSec: number,
  endSec: number,
): Promise<AudioBuffer | null> {
  const key = cacheKey(libraryId, startSec, endSec);
  const cached = trimmedCache.get(key);
  if (cached) return cached;

  const full = await decodeLibraryItem(ctx, libraryId);
  if (!full) return null;

  const trimmed = extractTrimmedBuffer(ctx, full, startSec, endSec);
  trimmedCache.set(key, trimmed);
  return trimmed;
}
