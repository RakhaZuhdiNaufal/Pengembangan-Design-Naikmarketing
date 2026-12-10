import { lazy } from 'react';

// Lazy dengan retry
export default function lazyWithRetry(importer, key = 'chunk') {
  return lazy(() =>
    importer().catch((err) => {
      const flag = `dnm_reload_${key}`;
      let alreadyReloaded = false;
      try {
        alreadyReloaded = sessionStorage.getItem(flag) === '1';
        if (!alreadyReloaded) sessionStorage.setItem(flag, '1');
      } catch {}
      if (!alreadyReloaded && typeof window !== 'undefined') {
        window.location.reload();
        // Placeholder kosong
        return { default: () => null };
      }
      throw err; // Ke ErrorBoundary
    })
  );
}
