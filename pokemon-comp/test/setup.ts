import { beforeAll, afterEach, vi } from 'vitest';
import { cleanup } from '@testing-library/react';
import '@testing-library/jest-dom';

// fetch polyfill
vi.stubGlobal('fetch', vi.fn());

// jsdom can't play audio: without this every playSound() prints "Not implemented: play()"
// plain functions (not vi.fn) so clearAllMocks / restoreAllMocks never undo them
Object.defineProperty(HTMLMediaElement.prototype, 'play', {
    configurable: true,
    writable: true,
    value: () => Promise.resolve(),
});
Object.defineProperty(HTMLMediaElement.prototype, 'pause', {
    configurable: true,
    writable: true,
    value: () => {},
});

beforeAll(() => {
    class ResizeObserverMock {
        observe = vi.fn();
        unobserve = vi.fn();
        disconnect = vi.fn();
    }

    vi.stubGlobal('ResizeObserver', ResizeObserverMock);
});

afterEach(() => {
    cleanup();
    vi.clearAllMocks(); // this resets fetch AND ResizeObserver mocks between tests
});