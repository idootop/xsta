import { configure, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useXRoot, useXState, XSta } from '../src/index.js';

describe('useCleanup', () => {
  beforeEach(() => {
    XSta.clear();
    configure({ reactStrictMode: true });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('should run the cleanup once on unmount under StrictMode', () => {
    function Child() {
      useXRoot('cleanup-once', { v: 1 });
      return null;
    }

    function App({ show }: { show: boolean }) {
      return <>{show && <Child />}</>;
    }

    const { rerender } = render(<App show />);
    expect(XSta.has('cleanup-once')).toBe(true);

    rerender(<App show={false} />);
    expect(XSta.has('cleanup-once')).toBe(false);
  });

  it('should keep the state after the StrictMode remount', () => {
    const renders: number[] = [];

    function Child() {
      useXState('kept', 1);
      render(<div />);
      return null;
    }

    function App() {
      const [count] = useXState('kept', 1);
      renders.push(count);
      return <>{count > 0 && <Child />}</>;
    }

    render(<App />);
    // The StrictMode remount must not wipe the store in between.
    expect(XSta.get('kept')).toBe(1);
  });

  it('should work when the runtime has no `process` global', () => {
    vi.stubGlobal('process', undefined);

    function App() {
      useXRoot('no-process', { v: 1 });
      return null;
    }

    expect(() => {
      const { unmount } = render(<App />);
      unmount();
    }).not.toThrow();
  });

  it('should still clean up when the runtime has no `process` global', () => {
    vi.stubGlobal('process', undefined);

    function Child() {
      useXRoot('no-process-cleanup', { v: 1 });
      return null;
    }

    function App({ show }: { show: boolean }) {
      return <>{show && <Child />}</>;
    }

    const { rerender } = render(<App show />);
    rerender(<App show={false} />);
    expect(XSta.has('no-process-cleanup')).toBe(false);
  });
});
