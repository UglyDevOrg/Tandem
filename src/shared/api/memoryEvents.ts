const EVENT = "tandem:memory-changed";

export function notifyMemoryChanged() {
  window.dispatchEvent(new Event(EVENT));
}

export function onMemoryChanged(handler: () => void) {
  window.addEventListener(EVENT, handler);
  return () => window.removeEventListener(EVENT, handler);
}
