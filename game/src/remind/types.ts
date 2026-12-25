import type { Note } from './plan';

export type Reminders = {
  /** False where there are no notifications at all. */
  can: boolean;
  /** Plans everything anew from what is true now. */
  sync: () => void;
  /** Asks the phone for permission. The player has said yes to our own question before. */
  ask: () => Promise<boolean>;
  /** Test builds only: sends the next reminder ten seconds from now. */
  sample: () => void;
  onTap: (f: (to: Note['to']) => void) => () => void;
};
