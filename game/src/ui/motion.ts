import { createContext, useContext } from 'react';

/** True when the phone or the player asked for less motion. */
export const CalmContext = createContext(false);
export const useCalm = () => useContext(CalmContext);
