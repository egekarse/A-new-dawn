import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { dayKey } from './days';

/** Today. Phones keep the game open overnight, so a screen has to notice the new day by itself. */
export function useToday(): string {
  const [day, setDay] = useState(() => dayKey());
  useEffect(() => {
    const look = () => setDay(dayKey());
    const id = setInterval(look, 20_000);
    const app = AppState.addEventListener('change', look);
    return () => {
      clearInterval(id);
      app.remove();
    };
  }, []);
  return day;
}
