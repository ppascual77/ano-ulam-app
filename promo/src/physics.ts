// A ball dropped onto the floor: real gravity, a bit of bounce, then rest.
// Returns height above the floor (px, >= 0) and the impacts so far.
export type Drop = {
  height: number; // px above floor
  velocity: number; // px/frame, negative = falling
  impacts: { frame: number; speed: number }[];
};

export function drop(frame: number, startHeight: number, fallFrames: number, restitution: number): Drop {
  const g = (2 * startHeight) / (fallFrames * fallFrames); // px/frame^2
  const impacts: { frame: number; speed: number }[] = [];

  let t0 = 0; // start of the current arc
  let h0 = startHeight;
  let v0 = 0; // upward positive
  for (let i = 0; i < 6; i++) {
    // time until this arc reaches the floor: h0 + v0 t - g t^2 / 2 = 0
    const tHit = (v0 + Math.sqrt(v0 * v0 + 2 * g * h0)) / g;
    if (frame < t0 + tHit) {
      const t = frame - t0;
      return { height: h0 + v0 * t - (g * t * t) / 2, velocity: v0 - g * t, impacts };
    }
    const speed = g * tHit - v0;
    impacts.push({ frame: t0 + tHit, speed });
    t0 += tHit;
    h0 = 0;
    v0 = speed * restitution;
    if (v0 < 1.5) break; // too small to see: come to rest
  }
  return { height: 0, velocity: 0, impacts };
}
