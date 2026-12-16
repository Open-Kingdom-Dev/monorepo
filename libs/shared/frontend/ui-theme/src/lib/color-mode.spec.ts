/** @jest-environment jsdom */
import { act, renderHook } from '@testing-library/react';
import {
  getColorMode,
  getResolvedColorMode,
  initializeColorMode,
  setColorMode,
  useColorMode,
} from './color-mode';

describe('color preference', () => {
  let dark: boolean;
  let media: EventTarget;

  beforeEach(() => {
    localStorage.clear();
    document.documentElement.className = '';
    dark = false;
    media = new EventTarget();
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: jest.fn(() => ({
        get matches() {
          return dark;
        },
        addEventListener: media.addEventListener.bind(media),
        removeEventListener: media.removeEventListener.bind(media),
      })),
    });
    setColorMode('system');
    localStorage.clear();
  });

  const changeSystem = (value: boolean) => {
    dark = value;
    media.dispatchEvent(new Event('change'));
  };

  it('uses the OS for a missing or invalid preference and follows changes', () => {
    localStorage.setItem('theme-mode', 'invalid');
    const cleanup = initializeColorMode();
    expect(getColorMode()).toBe('system');
    expect(getResolvedColorMode()).toBe('light');
    changeSystem(true);
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    changeSystem(false);
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    cleanup();
    changeSystem(true);
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });

  it('persists explicit modes, ignores OS changes, and restores the saved mode', () => {
    const cleanup = initializeColorMode();
    setColorMode('dark');
    expect(localStorage.getItem('theme-mode')).toBe('dark');
    changeSystem(false);
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    cleanup();
    document.documentElement.className = '';
    const restoreCleanup = initializeColorMode();
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    setColorMode('light');
    changeSystem(true);
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    setColorMode('system');
    expect(localStorage.getItem('theme-mode')).toBe('system');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    restoreCleanup();
  });

  it('updates the hook for selections, OS changes, and changes from another tab', () => {
    const { result } = renderHook(() => useColorMode());
    expect(result.current.mode).toBe('system');
    act(() => changeSystem(true));
    expect(result.current.resolvedMode).toBe('dark');
    act(() => result.current.setMode('light'));
    expect(result.current.mode).toBe('light');
    expect(result.current.resolvedMode).toBe('light');
    act(() => {
      localStorage.setItem('theme-mode', 'dark');
      window.dispatchEvent(new StorageEvent('storage', { key: 'theme-mode' }));
    });
    expect(result.current.mode).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    act(() => {
      localStorage.clear();
      window.dispatchEvent(new StorageEvent('storage', { key: null }));
    });
    expect(result.current.mode).toBe('system');
  });

  it('keeps an explicit selection usable when storage is blocked', () => {
    const write = jest
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementation(() => {
        throw new Error('blocked');
      });
    try {
      setColorMode('dark');
      expect(getColorMode()).toBe('dark');
      expect(document.documentElement.classList.contains('dark')).toBe(true);
      setColorMode('light');
      expect(getResolvedColorMode()).toBe('light');
    } finally {
      write.mockRestore();
    }
  });

  it('treats system mode as light when matchMedia is unavailable', () => {
    Reflect.deleteProperty(window, 'matchMedia');
    const { result, unmount } = renderHook(() => useColorMode());
    expect(result.current.mode).toBe('system');
    expect(result.current.resolvedMode).toBe('light');
    act(() => result.current.setMode('dark'));
    expect(result.current.resolvedMode).toBe('dark');
    unmount();
  });
});
