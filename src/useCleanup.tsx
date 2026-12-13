/** biome-ignore-all lint/correctness/useHookAtTopLevel: just do it */
import { useEffect, useRef } from 'react';

// `process` exists in Node and in most bundler setups, but not in every ESM
// runtime, so it is treated as optional instead of pulling in @types/node.
declare const process:
  | { env?: { NODE_ENV?: string | undefined } | undefined }
  | undefined;

/**
 * Whether the StrictMode-aware cleanup path should run.
 *
 * Read lazily and defensively: reading `process.env` at module scope would break
 * importing the library where `process` does not exist. Bundlers still fold
 * `process.env.NODE_ENV` into a literal, so a production build drops the
 * development handling.
 */
const isDev = () => {
  try {
    return (
      typeof process === 'undefined' || process.env?.NODE_ENV !== 'production'
    );
  } catch {
    return true;
  }
};

export function useCleanup(cleanup: () => void) {
  const refs = useRef({ render: 0, mount: 0, strictMode: false });
  // Both hooks always run: the branch lives inside the effect callbacks, never
  // around the hooks themselves, so the hook order cannot change at runtime.
  if (isDev() && refs.current.mount < 1) {
    refs.current.render++;
    if (refs.current.render > 1) refs.current.strictMode = true;
  }
  useEffect(() => {
    if (!isDev()) return cleanup; // react strict mode only enable in development
    refs.current.mount++;
    return () => {
      if (refs.current.strictMode && refs.current.mount !== 2) {
        return; // in react strict mode, we need to cleanup after the second mount
      }
      cleanup();
    };
  }, []);
}
