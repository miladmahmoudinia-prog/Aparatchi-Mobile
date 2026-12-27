// Coalesce background refreshes until scrolling/touch interaction is idle.
// This avoids replacing rows (and their heights) in the middle of a gesture.
let lastInteraction = 0;
let pending: (() => void) | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
export const markCatalogInteraction = () => { lastInteraction = Date.now(); };
export const isCatalogInteractionActive = () => Date.now() - lastInteraction < 500;
export const commitCatalogWhenIdle = (commit: () => void) => {
  pending = commit;
  if (timer) clearTimeout(timer);
  const flush = () => {
    const remaining = 500 - (Date.now() - lastInteraction);
    if (remaining > 0) { timer = setTimeout(flush, remaining); return; }
    timer = null;
    const latest = pending;
    pending = null;
    latest?.();
  };
  flush();
};

// Network I/O can continue while the user scrolls. CPU-heavy parsing and
// publication wait for a quiet frame instead of blocking native input.
export const waitForCatalogIdle = async (): Promise<void> => {
  while (isCatalogInteractionActive()) {
    await new Promise<void>((resolve) => setTimeout(resolve, 120));
  }
};
