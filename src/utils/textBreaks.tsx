import type { ReactNode } from 'react';

/** Long pad labels are often filenames with no spaces (e.g.
 * "OhComeAllYeFaithful") - without a hint, the browser can't wrap them and
 * they just overflow past the pad's edge into whatever's next to it.
 * Inserts an invisible <wbr/> at each lower->upper letter transition so the
 * browser *can* wrap there if it needs to, without touching the text
 * itself (a plain word like "GOOD DAY" round-trips unchanged). */
export function withWordBreaks(text: string): ReactNode {
  const parts = text.split(/(?<=[a-z0-9])(?=[A-Z])/);
  if (parts.length <= 1) return text;
  return parts.flatMap((part, i) => (i === 0 ? [part] : [<wbr key={i} />, part]));
}
