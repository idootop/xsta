## 3.1.1

- **Fixed**: `useCleanup` no longer reads `process.env.NODE_ENV` directly. Importing the library threw `ReferenceError: process is not defined` in ESM runtimes without a `process` global (browsers loading the module directly, some Deno/Bun setups). The check is now read lazily behind a `typeof process === 'undefined'` guard, the same way jotai, zustand and react-redux do it, so bundlers still fold the production branch away.
- **Fixed**: `useCleanup` called a different number of hooks in production and development. The environment check now only branches inside the effect callbacks, so the hook order can never change at runtime.
- **Improved**: Added tests covering the StrictMode cleanup behaviour and runtimes without a `process` global (92 cases total).

## 3.1.0

- **Fixed**: Switching the key of a mounted hook (`useXState`, `useXComputed`, `XWatch`, `XMemo`) now reads the new key right away and stops following the previous one. Detail pages, list items and store switching no longer keep showing stale state.
- **Fixed**: `XMemo` children are now rendered as part of a component instead of inside the `transform` callback, so they may use hooks (`useState`, `useMemo`, ...) and keep their state across re-renders. Rendering is still skipped while the watched value is unchanged.
- **Fixed**: A state updated with `silent: true` is no longer shown stale by a component that re-renders for another reason.
- **Added**: Optional equality function for `useXComputed` and `createXStore().useXComputed` (`isEqual`, defaults to shallow equality), for derived arrays or objects that should be compared by content.
- **Added**: Store benchmarks (`pnpm bench`) covering updates, reads, notifications and subscription churn.
- **Improved**: Smaller bundle (`index.js` 4.16 kB -> 3.88 kB) after removing redundant lookups and branches from the store and hooks.
- **Improved**: Expanded test suite from 66 to 88 cases, including dynamic keys, the store lifecycle, error paths and custom equality.

## 3.0.0

- **Breaking**: Complete rewrite of XSta v3 with simplified API and improved architecture.
- **Added**: `createXStore` - New store creation API for managing state.
- **Added**: `useXState` - Enhanced state hook with improved setState functionality.
- **Added**: `useXRoot` - New hook for managing the lifecycle of state.
- **Added**: `useXComputed` - New hook for computed values based on store state.
- **Added**: `XMemo` - Component wrapper for memoized rendering with value transformation support.
- **Added**: `XWatch` - Component wrapper for watching state changes with value transformation support.
- **Added**: `useCleanup` - Fix for React StrictMode compatibility issues.
- **Added**: Comprehensive test suite with Vitest configuration covering all state management features.
- **Improved**: Library remains ultra-lightweight at less than 200 lines of code.
- **Changed**: Removed example folder from repository to reduce bundle size.
- **Changed**: Migrated from Prettier to Biome for code formatting.
- **Changed**: Updated documentation structure with separate English and Chinese docs.
- **Changed**: Updated license attribution and package description for better clarity.

## 2.2.0

- **Fixed**: Disallow static ReactNode, enforce builder-only children for XConsumer.

## 2.0.0

- **Added**: XStaManager - provides a unified interface for basic state management operations.
- **Changed**: Notification sent to components to rebuild when their associated state is deleted, improving reactivity.

## 1.0.2

- **Added**: Support for implicit state updates with automatic component re-rendering.

## 1.0.1

- **Improved**: Example code demonstrating how to access and update global state from external functions.

## 1.0.0

- Initial release of the state management library.
