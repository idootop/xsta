/**
 * Store micro-benchmarks.
 *
 * `tinybench` is the benchmark engine shipped with Vitest, so this measures the
 * same way `vitest bench` would while running a plain Node script (Vitest 5 no
 * longer exposes `bench` from its main entry).
 *
 * Run with `pnpm bench` (builds first, so the numbers describe the published
 * output rather than the sources).
 */
import { Bench } from 'tinybench';

import { createXStore, XSta } from '../dist/index.js';

const round = (n) => Math.round(n);

const bench = new Bench({ warmupTime: 100, time: 500 });

// Store creation is only the setup for the measurements below.
const scalar = createXStore('bench:scalar', { n: 0 });
const object = createXStore('bench:object', {
  n: 0,
  text: 'hello',
  nest: { a: 1 },
});
const subscribed = createXStore('bench:subscribed', { n: 0 });
const fans = createXStore('bench:fanout', { n: 0 });
const listed = createXStore('bench:array', { items: [1, 2, 3] });

XSta.subscribe('bench:scalar', () => {});
XSta.subscribe('bench:subscribed', () => {});
for (let i = 0; i < 100; i++) XSta.subscribe('bench:fanout', () => {});

bench.add('set(state) scalar update', () => {
  scalar.setState((s) => ({ n: s.n + 1 }));
});

bench.add('set(state) object merge', () => {
  object.setState((s) => ({ n: s.n + 1 }));
});

bench.add('set(state) draft style in place', () => {
  object.setState((s) => {
    s.n++;
  });
});

bench.add('get(state) read', () => {
  scalar.getState();
});

bench.add('set(state) with 1 subscriber', () => {
  subscribed.setState((s) => ({ n: s.n + 1 }));
});

bench.add('set(state) with 100 subscribers', () => {
  fans.setState((s) => ({ n: s.n + 1 }));
});

bench.add('subscribe + unsubscribe', () => {
  const unsubscribe = XSta.subscribe('bench:array', () => {});
  unsubscribe?.();
});

bench.add('set(state) unchanged (short circuit)', () => {
  listed.setState({ items: listed.getState().items });
});

await bench.run();

const rows = bench.tasks.map(({ name, result }) => ({
  name,
  'ops/sec': round(result.throughput.mean),
  'mean (ns)': +(result.latency.mean * 1e6).toFixed(1),
  'p75 (ns)': +(result.latency.p75 * 1e6).toFixed(1),
}));

console.table(rows);
