import { useSyncExternalStore } from 'react';

export type ColorMode = 'light' | 'dark' | 'system';

const STORAGE_KEY = 'theme-mode';
const CHANGE_EVENT = 'color-mode-change';
let memoryMode: ColorMode = 'system';
let memoryOnly = false;

export function getColorMode(): ColorMode {
  if (typeof window === 'undefined') return 'system';
  if (memoryOnly) return memoryMode;
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return stored === 'light' || stored === 'dark' ? stored : 'system';
  } catch {
    return memoryMode;
  }
}

/** Undefined where matchMedia is unavailable (e.g. jsdom); system mode then resolves to light. */
function darkSchemeQuery(): MediaQueryList | undefined {
  return typeof window === 'undefined'
    ? undefined
    : window.matchMedia?.('(prefers-color-scheme: dark)');
}

export function getResolvedColorMode(): 'light' | 'dark' {
  const mode = getColorMode();
  if (mode !== 'system') return mode;
  return darkSchemeQuery()?.matches ? 'dark' : 'light';
}

function applyColorMode(): void {
  document.documentElement.classList.toggle(
    'dark',
    getResolvedColorMode() === 'dark'
  );
}

export function setColorMode(mode: ColorMode): void {
  memoryMode = mode;
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, mode);
    memoryOnly = false;
  } catch {
    // Keep the choice usable when storage is unavailable.
    memoryOnly = true;
  }
  applyColorMode();
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

function subscribe(callback: () => void) {
  const media = darkSchemeQuery();
  const update = () => {
    applyColorMode();
    callback();
  };
  const storage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY || event.key === null) update();
  };
  window.addEventListener(CHANGE_EVENT, update);
  window.addEventListener('storage', storage);
  media?.addEventListener('change', update);
  applyColorMode();
  return () => {
    window.removeEventListener(CHANGE_EVENT, update);
    window.removeEventListener('storage', storage);
    media?.removeEventListener('change', update);
  };
}

/** Call once at app startup; the returned function removes the listeners. */
export function initializeColorMode(): () => void {
  return subscribe(() => undefined);
}

export function useColorMode() {
  const mode = useSyncExternalStore(
    subscribe,
    getColorMode,
    () => 'system' as const
  );
  const resolvedMode = useSyncExternalStore(
    subscribe,
    getResolvedColorMode,
    () => 'light' as const
  );
  return { mode, resolvedMode, setMode: setColorMode } as const;
}
