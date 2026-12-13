import { act, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { beforeEach, describe, expect, it } from 'vitest';

import {
  createXStore,
  useXComputed,
  useXState,
  XMemo,
  XSta,
} from '../src/index.js';

describe('dynamic keys', () => {
  beforeEach(() => {
    XSta.clear();
  });

  it('should read the new key when the key changes', () => {
    function App({ k }: { k: string }) {
      const [value] = useXState(k);
      return <div data-testid="value">{String(value)}</div>;
    }

    XSta.set('a', 'A');
    XSta.set('b', 'B');

    const { rerender } = render(<App k="a" />);
    expect(screen.getByTestId('value').textContent).toBe('A');

    rerender(<App k="b" />);
    expect(screen.getByTestId('value').textContent).toBe('B');
  });

  it('should follow the new key after the key changes', () => {
    function App({ k }: { k: string }) {
      const [value] = useXState(k);
      return <div data-testid="value">{String(value)}</div>;
    }

    XSta.set('a', 1);
    XSta.set('b', 2);

    const { rerender } = render(<App k="a" />);
    rerender(<App k="b" />);

    act(() => {
      XSta.set('b', 20);
    });
    expect(screen.getByTestId('value').textContent).toBe('20');
  });

  it('should stop following the previous key after the key changes', () => {
    let renders = 0;
    function App({ k }: { k: string }) {
      const [value] = useXState(k);
      renders++;
      return <div data-testid="value">{String(value)}</div>;
    }

    XSta.set('a', 1);
    XSta.set('b', 2);

    const { rerender } = render(<App k="a" />);
    rerender(<App k="b" />);
    const rendersAfterSwitch = renders;

    act(() => {
      XSta.set('a', 100);
    });

    expect(renders).toBe(rendersAfterSwitch);
    expect(screen.getByTestId('value').textContent).toBe('2');
  });

  it('should support switching stores', () => {
    const storeA = createXStore('switch-a', { count: 1 });
    const storeB = createXStore('switch-b', { count: 2 });
    type Store = typeof storeA;

    function App({ store }: { store: Store }) {
      const count = store.useXComputed((s) => s.count);
      return <div data-testid="count">{count}</div>;
    }

    const { rerender } = render(<App store={storeA} />);
    expect(screen.getByTestId('count').textContent).toBe('1');

    rerender(<App store={storeB} />);
    expect(screen.getByTestId('count').textContent).toBe('2');
  });
});

describe('XMemo children', () => {
  beforeEach(() => {
    XSta.clear();
  });

  it('should allow children to use hooks', () => {
    function Counter({ start }: { start: number }) {
      const [count, setCount] = useState(start);
      return (
        <button data-testid="inner" onClick={() => setCount(count + 1)}>
          {count}
        </button>
      );
    }

    XSta.set('memo-hooks', 5);

    function App() {
      return (
        <XMemo watch={(s: number) => s} xKey="memo-hooks">
          {(value) => <Counter start={value * 10} />}
        </XMemo>
      );
    }

    render(<App />);
    expect(screen.getByTestId('inner').textContent).toBe('50');

    act(() => {
      screen.getByTestId('inner').click();
    });
    expect(screen.getByTestId('inner').textContent).toBe('51');

    act(() => {
      XSta.set('memo-hooks', 60);
    });
    // The child component stays mounted, so its local state survives.
    expect(screen.getByTestId('inner').textContent).toBe('51');
  });

  it('should keep children state across parent re-renders that do not change the value', () => {
    let renders = 0;

    function Child() {
      const [n, setN] = useState(0);
      renders++;
      return (
        <button data-testid="child" onClick={() => setN(n + 1)}>
          {n}
        </button>
      );
    }

    XSta.set('memo-unrelated', 0);

    function App() {
      const [, setTick] = useState(0);
      return (
        <div>
          <XMemo watch={(s: number) => s} xKey="memo-unrelated">
            {() => <Child />}
          </XMemo>
          <button data-testid="tick" onClick={() => setTick((t) => t + 1)}>
            tick
          </button>
        </div>
      );
    }

    render(<App />);
    act(() => {
      screen.getByTestId('child').click();
    });
    const rendersAfterClick = renders;

    act(() => {
      screen.getByTestId('tick').click();
    });

    expect(screen.getByTestId('child').textContent).toBe('1');
    expect(renders).toBe(rendersAfterClick);
  });
});

describe('custom equality', () => {
  beforeEach(() => {
    XSta.clear();
  });

  it('should support a custom equality function in useXComputed', () => {
    let renders = 0;

    function App() {
      const selected = useXComputed(
        'custom-eq',
        (s: { items: number[] }) => s.items,
        undefined,
        (a, b) => a.length === b.length,
      );
      renders++;
      return <div data-testid="value">{selected.length}</div>;
    }

    XSta.set('custom-eq', { items: [1, 2] });
    render(<App />);
    const before = renders;

    act(() => {
      XSta.set('custom-eq', { items: [3, 4] });
    });

    expect(renders).toBe(before);
    expect(screen.getByTestId('value').textContent).toBe('2');
  });

  it('should support a custom equality function through createXStore', () => {
    let renders = 0;
    const store = createXStore('custom-eq-store', { items: [1, 2] });

    function App() {
      const items = store.useXComputed(
        (s) => s.items,
        undefined,
        (a, b) => a.length === b.length,
      );
      renders++;
      return <div data-testid="value">{items.length}</div>;
    }

    render(<App />);
    const before = renders;

    act(() => {
      store.setState({ items: [3, 4] });
    });

    expect(renders).toBe(before);
  });

  it('should re-render when the custom equality says the values differ', () => {
    function App() {
      const count = useXComputed(
        'custom-eq-change',
        (s: { count: number }) => s.count,
        undefined,
        (a, b) => a === b,
      );
      return <div data-testid="value">{count}</div>;
    }

    XSta.set('custom-eq-change', { count: 1 });
    render(<App />);

    act(() => {
      XSta.set('custom-eq-change', { count: 2 });
    });

    expect(screen.getByTestId('value').textContent).toBe('2');
  });
});
