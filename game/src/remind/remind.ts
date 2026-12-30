/** The browser sends no reminders. Phones use remind.native.ts. */
import type { Reminders } from './types';

export const remind: Reminders = { can: false, sync: () => {}, ask: async () => false, sample: () => {}, onTap: () => () => {} };
