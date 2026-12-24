export interface SpringState {
  value: number;
  velocity: number;
}

/**
 * Critically-damped spring step with dt clamped to avoid tab-switch spikes.
 */
export function stepSpring(
  state: SpringState,
  target: number,
  stiffness = 18,
  damping = 8.5,
  dt = 0.016
): number {
  const safeDt = Math.min(Math.max(dt, 0.001), 0.05);
  const force = -stiffness * (state.value - target) - damping * state.velocity;
  state.velocity += force * safeDt;
  state.value += state.velocity * safeDt;
  return state.value;
}

/**
 * Smooth Lissajous curve coordinate for organic ambient flyer motion.
 */
export function lissajousOffset(
  timeSec: number,
  ampX: number,
  ampY: number,
  freqA: number,
  freqB: number,
  phase: number
): { dx: number; dy: number } {
  return {
    dx: Math.sin(timeSec * freqA + phase) * ampX,
    dy: Math.cos(timeSec * freqB + phase * 0.7) * ampY,
  };
}
