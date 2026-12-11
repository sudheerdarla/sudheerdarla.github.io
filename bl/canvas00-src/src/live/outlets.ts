// News outlets and their track record: how often their sentiment matched the next price move.
import type { Outlet } from './types';

// Sample outlets, clearly labelled. Their starting track records are made up for testing.
export const SAMPLE_OUTLETS: Outlet[] = [
  { id: 'sample-ledger', name: 'Sample · Ledger Daily', sample: true, hits: 14, total: 20 },
  { id: 'sample-herald', name: 'Sample · Chain Herald', sample: true, hits: 12, total: 20 },
  { id: 'sample-wire', name: 'Sample · Block Wire', sample: true, hits: 11, total: 20 },
  { id: 'sample-pulse', name: 'Sample · Market Pulse', sample: true, hits: 10, total: 20 },
];

/** Score with a neutral prior so a new outlet starts near 50%. */
export const score = (o: Pick<Outlet, 'hits' | 'total'>) => (o.hits + 2) / (o.total + 4);

export function bestOutlet(outlets: Outlet[]): Outlet | undefined {
  return [...outlets].sort((a, b) => score(b) - score(a))[0];
}

export const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
