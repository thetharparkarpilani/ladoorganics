/** One visitor-controlled switch for decorative motion, remembered on this device. */
const KEY = "lado-motion-paused";
const EVENT = "lado:motion";

export function isMotionPaused(): boolean {
  try {
    return window.localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

export function setMotionPaused(paused: boolean) {
  try {
    window.localStorage.setItem(KEY, paused ? "1" : "0");
  } catch {
    // Storage can be blocked; the switch still works until the page is left.
  }
  window.dispatchEvent(new CustomEvent<boolean>(EVENT, { detail: paused }));
}

/** True when the device does not ask for reduced motion and the visitor has not paused it. */
export function watchMotion(onChange: (allowed: boolean) => void): () => void {
  const query = window.matchMedia("(prefers-reduced-motion: reduce)");
  let paused = isMotionPaused();
  const update = () => onChange(!paused && !query.matches);
  const onSwitch = (event: Event) => {
    paused = (event as CustomEvent<boolean>).detail;
    update();
  };
  window.addEventListener(EVENT, onSwitch);
  query.addEventListener("change", update);
  update();
  return () => {
    window.removeEventListener(EVENT, onSwitch);
    query.removeEventListener("change", update);
  };
}
