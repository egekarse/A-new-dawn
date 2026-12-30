/** Demo mode for ourselves: nothing runs out, every level is open and no ad plays. Builds for a store do not have it at all. */
import Constants from 'expo-constants';
import { getData, useStore } from './store';

/** Set by app.config.js, and never in a build made with STORE_BUILD=1. */
export const DEMO = Constants.expoConfig?.extra?.demo === true;
export const demoOn = () => DEMO && getData().settings.demo;
export const useDemo = () => useStore((d) => DEMO && d.settings.demo);
