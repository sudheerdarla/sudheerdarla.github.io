import { createContext, useContext } from 'react';
import type { SimResult } from './engine/simulate';

export const EMPTY_SIM: SimResult = { readouts: {}, outputs: {}, edges: {}, news: {}, activity: [] };
export const SimContext = createContext<SimResult>(EMPTY_SIM);
export const useSim = () => useContext(SimContext);
