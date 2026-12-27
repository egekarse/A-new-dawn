/** The browser keeps everything to itself. Phones use cloud.native.ts. */
import type { Cloud } from './types';

export const cloud: Cloud = { now: () => 'none', watch: () => () => {}, state: async () => 'none', signIn: async () => false, player: async () => {}, sync: async () => false, clear: async () => false, start: () => {} };
