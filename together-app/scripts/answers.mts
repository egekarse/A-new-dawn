/** The daily weaves around today, with their answers, for scripts/phone.py. */
import { dailyRun, dayKey } from '../src/core/levels';
const out: Record<string, unknown> = {};
for (let i = -2; i <= 2; i++) { const k = dayKey(new Date(Date.now() + i * 86400000)); out[k] = dailyRun(k).rounds; }
console.log(JSON.stringify(out));
