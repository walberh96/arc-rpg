// How each workout is done: three steps, the most common mistake and a figure that moves. Kept out of
// index.ts, so the server does not load it: import it from '@rankborn/rules/howto'.

import type { Figure } from './figure.ts';
import { agi } from './howto/agi.ts';
import { cor } from './howto/cor.ts';
import { sta } from './howto/sta.ts';
import { str } from './howto/str.ts';

export type HowTo = {
  /** How to do it, one action a step. */
  steps: [string, string, string];
  /** The most common mistake, and what to do instead. */
  mistake: string;
  figure: Figure;
};

export const HOW: Record<string, HowTo> = { ...str, ...cor, ...agi, ...sta };
export * from './figure.ts';
