export type Route = { name: 'home' } | { name: 'levels' } | { name: 'level'; index: number } | { name: 'endless' } | { name: 'daily' } | { name: 'album' } | { name: 'settings' };
export type Go = (to: Route) => void;

/** Where the system back button leads. */
export const parentOf = (r: Route): Route | null => (r.name === 'home' ? null : r.name === 'level' ? { name: 'levels' } : { name: 'home' });
