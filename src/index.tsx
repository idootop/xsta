import { shallowEqual } from '@del-wang/equals';
import React from 'react';

import { useCleanup } from './useCleanup.js';

type PlainObject = Record<any, {}>;
type IOptions = { silent?: boolean };
type SetState<S = any> =
  (S | Partial<S>) | ((prev: S) => S | Partial<S> | void);
type TEqualityFn<T = any> = (prev: T, next: T) => boolean;
type TStore = { state: any; callbacks: Set<VoidFunction> };

const GLOBAL_STORE = new Map<string, TStore>();
const isPlainObject = (value: any) =>
  value != null && value.__proto__ === Object.prototype;

export const XSta = {
  keys: () => Array.from(GLOBAL_STORE.keys()),
  has: (key: string) => GLOBAL_STORE.has(key),
  clear: () => GLOBAL_STORE.clear(),
  delete: (key: string) => GLOBAL_STORE.delete(key),
  subscribe(key: string, callback: () => void) {
    GLOBAL_STORE.get(key)?.callbacks.add(callback);
    return () => GLOBAL_STORE.get(key)?.callbacks.delete(callback);
  },
  get: <S = any>(key: string) => {
    const store = GLOBAL_STORE.get(key);
    if (!store) throw new Error(`XSta.get: ${key} not found`);
    return store.state as S;
  },
  set<S = any>(key: string, newState: SetState<S>, options?: IOptions) {
    let needRefresh = false;
    const store = GLOBAL_STORE.get(key);
    const currentState = store?.state;
    let isPlainObj = isPlainObject(newState) || isPlainObject(currentState);
    if (typeof newState === 'function') {
      newState = (newState as Function)(currentState);
      // draft style updates mutate in place and return nothing
      needRefresh = isPlainObj && newState === undefined;
      if (!needRefresh) isPlainObj = isPlainObj || isPlainObject(newState);
    }
    newState = isPlainObj ? { ...currentState, ...newState } : newState;
    if (!needRefresh && shallowEqual(newState, currentState)) return;
    if (!store) {
      GLOBAL_STORE.set(key, { state: newState, callbacks: new Set() });
      return;
    }
    store.state = newState;
    if (!options?.silent) store.callbacks.forEach((callback) => callback());
  },
};

export function useXComputed<S = any, V = S, D = V>(
  key: string,
  watch?: (state: S) => V,
  transform?: (value: V) => D,
  isEqual: TEqualityFn = shallowEqual,
) {
  const r = React.useRef<any>({}).current;
  r.watch = watch;
  r.transform = transform ?? ((v: V) => v as any);
  r.isEqual = isEqual;
  // Re-read when the source changes: a new key, or (without watch) a state that
  // moved while nobody notified, e.g. a silent update. Reusing the value for the
  // same source is what lets XMemo skip unrelated updates.
  const state = XSta.get(key);
  if (!r.key || r.key !== key || (!r.watch && r.state !== state)) {
    r.key = key;
    r.state = state;
    r.prev = r.watch ? r.watch(state) : state;
    r.value = r.transform(r.prev);
  }
  const [, force] = React.useState(0);
  r.rebuild = () => force((n) => n + 1);
  React.useEffect(
    () =>
      XSta.subscribe(key, () => {
        let current = XSta.get(key);
        if (r.watch) {
          current = r.watch(current);
          if (r.isEqual(current, r.prev)) return;
        }
        r.prev = current;
        r.value = r.transform(current);
        r.rebuild();
      }) as () => void,
    [key],
  );
  return r.value as D;
}

const NULL = Symbol('NULL');
type InitialState<S = any> = S | (() => S) | typeof NULL;
const initState = (key: string, state: InitialState) =>
  !GLOBAL_STORE.has(key) && state !== NULL && XSta.set(key, state);
export function useXState<S = any>(key: string, state: InitialState<S> = NULL) {
  initState(key, state); // only initialize once
  return [
    useXComputed<S>(key),
    React.useCallback(
      (newState: SetState<S>, options?: IOptions) =>
        XSta.set<S>(key, newState, options),
      [key],
    ),
  ] as const;
}

export function useXRoot<S = any>(key: string, state: InitialState<S> = NULL) {
  initState(key, state); // only initialize once
  useCleanup(() => XSta.delete(key)); // destroy on unmount
}

interface WatchProps<S = any, V = S, D = V> {
  xKey: string;
  watch?: (state: S) => V;
  transform?: (value: V) => D;
  children: (state: D) => React.ReactNode;
}

export function XWatch<S = any, V = S, D = V>(props: WatchProps<S, V, D>) {
  const { xKey, watch, transform, children } = props;
  return children(useXComputed(xKey, watch, transform));
}

// children renders under this component so it may use hooks, and the shallow
// compare keeps it from re-rendering while the watched value is unchanged.
const XMemoNode = React.memo(
  ({ v, render }: { v: any; render: (value: any) => React.ReactNode }) =>
    render(v) as any,
  ({ v: a }, { v: b }) => shallowEqual(a, b),
);

export function XMemo<S = any, V = S, D = V>(props: WatchProps<S, V, D>) {
  const { xKey, watch, transform, children } = props;
  const value = useXComputed(xKey, watch, transform);
  return <XMemoNode render={children} v={value} />;
}

let id = 0;
export function createXStore<S extends PlainObject>(
  keyOrInitialState?: string | S,
  state: S | typeof NULL = NULL,
) {
  const hasKey = state !== NULL;
  const key = hasKey ? (keyOrInitialState as string) : (id++).toString();
  XSta.set(key, !hasKey ? keyOrInitialState : state);
  return {
    getState: () => XSta.get<S>(key),
    setState: (newState: SetState<S>, options?: IOptions) =>
      XSta.set<S>(key, newState, options),
    useXState: () => useXState<S>(key),
    useXComputed: <V = S, D = V>(
      watch: (state: S) => V,
      transform?: (value: V) => D,
      isEqual?: TEqualityFn<D>,
    ) => useXComputed<S, V, D>(key, watch, transform, isEqual),
    XMemo: <V = S, D = V>(p: Omit<WatchProps<S, V, D>, 'xKey'>) => (
      <XMemo {...p} xKey={key} />
    ),
    XWatch: <V = S, D = V>(p: Omit<WatchProps<S, V, D>, 'xKey'>) => (
      <XWatch {...p} xKey={key} />
    ),
  };
}
