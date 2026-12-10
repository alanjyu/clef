import { applyTheme } from './theme.js';

// The old origin can pass its saved theme and best streak once in the fragment.
// Fragments stay in the browser; this data is never sent to either web server.
export function restoreMigratedSettings() {
  const fragment = new URLSearchParams(location.hash.slice(1));
  const migrated = fragment.get('clef-migrate');
  if (!migrated) return;
  try {
    const settings = JSON.parse(migrated);
    if (['light', 'dark'].includes(settings.theme) && !['light', 'dark'].includes(localStorage.getItem('theme'))) {
      applyTheme(settings.theme);
    }
    const best = Number(settings.best);
    const saved = Number(localStorage.getItem('clef-best-streak')) || 0;
    if (Number.isSafeInteger(best) && best > 0 && best > saved) {
      localStorage.setItem('clef-best-streak', String(best));
    }
  } catch {
    // Missing storage or an invalid migration fragment must not block practice.
  } finally {
    fragment.delete('clef-migrate');
    const hash = fragment.toString();
    history.replaceState(null, '', location.pathname + location.search + (hash ? '#' + hash : ''));
  }
}
