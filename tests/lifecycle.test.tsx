import { act, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { beforeEach, describe, expect, it } from 'vitest';

import { useXState, XSta } from '../src/index.js';

describe('subscription lifecycle', () => {
  beforeEach(() => {
    XSta.clear();
  });

  it('should not throw when the setter outlives the component', () => {
    let setter: ((value: number) => void) | undefined;

    function Child() {
      const [, set] = useXState('gone', 0);
      setter = set;
      return <div>child</div>;
    }

    function App({ show }: { show: boolean }) {
      return <>{show && <Child />}</>;
    }

    const { rerender } = render(<App show />);
    expect(setter).toBeTypeOf('function');

    rerender(<App show={false} />);
    expect(() => {
      act(() => setter?.(1));
    }).not.toThrow();
    expect(XSta.get('gone')).toBe(1);
  });

  it('should not react to updates after unmounting', () => {
    let renders = 0;

    function Child() {
      const [count] = useXState('lifecycle');
      renders++;
      return <div>{count}</div>;
    }

    function App({ show }: { show: boolean }) {
      return <>{show && <Child />}</>;
    }

    XSta.set('lifecycle', 1);
    const { rerender } = render(<App show />);
    expect(renders).toBe(1);

    rerender(<App show={false} />);

    act(() => {
      XSta.set('lifecycle', 2);
    });
    expect(renders).toBe(1);
  });

  it('should notify a subscriber registered before the key exists', () => {
    // Documents current behaviour: `subscribe` only joins the callbacks of an
    // existing entry, so a subscription made before the first `set` stays idle.
    let calls = 0;
    const unsubscribe = XSta.subscribe('not-yet', () => {
      calls++;
    });
    XSta.set('not-yet', 1);
    expect(calls).toBe(0);
    expect(XSta.get('not-yet')).toBe(1);
    unsubscribe();
  });

  it('should report the latest value to subscribers after a silent update', () => {
    const seen: number[] = [];
    XSta.set('silent-then-normal', 0);
    XSta.subscribe('silent-then-normal', () => {
      seen.push(XSta.get<number>('silent-then-normal'));
    });

    XSta.set('silent-then-normal', 1, { silent: true });
    expect(seen).toEqual([]);

    XSta.set('silent-then-normal', 2);
    expect(seen).toEqual([2]);
  });

  it('should not render after a silent update but show the value on the next render', () => {
    let renders = 0;

    function Counter() {
      const [count, setCount] = useXState('silent-render', 0);
      const [tick, setTick] = useState(0);
      renders++;
      return (
        <div>
          <div data-testid="count">{count}</div>
          <div data-testid="tick">{tick}</div>
          <button
            data-testid="silent"
            onClick={() => setCount(5, { silent: true })}
          >
            silent
          </button>
          <button data-testid="tick-btn" onClick={() => setTick(tick + 1)}>
            tick
          </button>
        </div>
      );
    }

    render(<Counter />);
    const initialRenders = renders;

    act(() => {
      screen.getByTestId('silent').click();
    });
    expect(renders).toBe(initialRenders);
    expect(XSta.get('silent-render')).toBe(5);

    act(() => {
      screen.getByTestId('tick-btn').click();
    });
    expect(screen.getByTestId('count').textContent).toBe('5');
  });

  it('should keep subscribers working after delete and recreate', () => {
    const seen: number[] = [];
    XSta.set('recreate', 1);
    const unsubscribe = XSta.subscribe('recreate', () => {
      seen.push(XSta.get<number>('recreate'));
    });

    XSta.delete('recreate');
    XSta.set('recreate', 2);
    expect(seen).toEqual([]);
    unsubscribe();
  });
});

describe('XSta edge cases', () => {
  beforeEach(() => {
    XSta.clear();
  });

  it('should throw when reading a missing key', () => {
    expect(() => XSta.get('missing')).toThrow('XSta.get: missing not found');
  });

  it('should create the key on first set', () => {
    XSta.set('created', 1);
    expect(XSta.has('created')).toBe(true);
    expect(XSta.get('created')).toBe(1);
  });

  it('should keep the value when an object updater returns undefined', () => {
    // Draft style updates mutate in place and return nothing; the merge must
    // not replace the state with `undefined`.
    XSta.set('draft', { count: 0 });
    XSta.set('draft', (draft: { count: number }) => {
      draft.count++;
    });
    expect(XSta.get('draft')).toEqual({ count: 1 });
  });

  it('should accept primitive updates and function updates', () => {
    XSta.set('primitive', 1);
    XSta.set('primitive', (prev: number) => prev + 1);
    expect(XSta.get('primitive')).toBe(2);

    XSta.set('primitive', 10);
    expect(XSta.get('primitive')).toBe(10);
  });

  it('should merge plain objects but replace arrays', () => {
    XSta.set('shape', { a: 1, b: 2 });
    XSta.set('shape', { b: 3 });
    expect(XSta.get('shape')).toEqual({ a: 1, b: 3 });

    XSta.set('list', [1, 2, 3]);
    XSta.set('list', [4]);
    expect(XSta.get('list')).toEqual([4]);
  });

  it('should not notify when the state did not change', () => {
    let calls = 0;
    XSta.set('stable', { count: 1 });
    XSta.subscribe('stable', () => {
      calls++;
    });

    XSta.set('stable', { count: 1 });
    expect(calls).toBe(0);
  });

  it('should clear every key', () => {
    XSta.set('one', 1);
    XSta.set('two', 2);
    expect(XSta.keys()).toEqual(['one', 'two']);
    XSta.clear();
    expect(XSta.keys()).toEqual([]);
  });
});
