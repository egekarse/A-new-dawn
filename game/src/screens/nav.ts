export type Route = { name: 'home' } | { name: 'levels' } | { name: 'level'; index: number } | { name: 'endless' } | { name: 'daily'; day?: string } | { name: 'days'; day?: string } | { name: 'album' } | { name: 'settings' };
export type Go = (to: Route) => void;

/** Where the system back button leads. */
export const parentOf = (r: Route): Route | null => (r.name === 'home' ? null : r.name === 'level' ? { name: 'levels' } : r.name === 'daily' && r.day ? { name: 'days', day: r.day } : { name: 'home' });
