export const DRONE_DURATIONS = [15, 20, 30] as const;
export type DroneDuration = (typeof DRONE_DURATIONS)[number];

export interface DronePose {
  x: number;
  y: number;
  z: number;
  tx: number;
  ty: number;
  tz: number;
}

const CENTER = { x: 0.4, z: 0.4 };
const APPROACH_END = 0.22;
const ORBIT_END = 0.74;
const START_ANGLE = 0.45;

const smooth = (t: number) => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Cinematic drone camera pose: distant approach -> swoop around residence -> overhead roof reveal */
export function dronePose(u: number): DronePose {
  const p = Math.min(1, Math.max(0, u));
  const a = smooth(p / APPROACH_END);
  const b = smooth((p - APPROACH_END) / (ORBIT_END - APPROACH_END));
  const c = smooth((p - ORBIT_END) / (1 - ORBIT_END));
  const around = smooth((p - APPROACH_END * 0.7) / (1 - APPROACH_END * 0.7));

  const radius = lerp(lerp(lerp(56, 26, a), 22, b), 6.5, c);
  const height = lerp(lerp(lerp(20, 9.5, a), 13.5, b), 34, c);
  const angle = START_ANGLE - 0.5 * (1 - a) + (Math.PI * 2 + 1.0) * around;

  return {
    x: CENTER.x + Math.sin(angle) * radius,
    y: height,
    z: CENTER.z + Math.cos(angle) * radius,
    tx: CENTER.x,
    ty: lerp(lerp(5.2, 3.8, a), 4.2, c),
    tz: CENTER.z,
  };
}
