// The shapes the scan's line turns into (FruitWave), each drawn as one
// stroke, like the wave: from the top, down the left, along the bottom and
// up the right. So the wave's left end becomes a fruit's left side and its
// two ends meet at the stem, and nothing crosses over on the way.
// Around (0, 0), about 90 tall.

type Curve = [number, number, number, number, number, number];
type Outline = { from: [number, number]; curves: Curve[] };

/** Every shape has as many points, so one can slide into the next. */
export const SHAPE_POINTS = 97;

const APPLE: Outline = {
  from: [0, -26],
  curves: [
    [-10, -36, -43, -36, -43, -2],
    [-43, 25, -25, 45, -11, 44],
    [-5, 43, -4, 41, 0, 41],
    [4, 41, 5, 43, 11, 44],
    [25, 45, 43, 25, 43, -2],
    [43, -36, 10, -36, 0, -26],
    [0, -34, 2, -41, 7, -46],
  ],
};
const BANANA: Outline = {
  from: [31, -42],
  curves: [
    [27, -10, 2, 12, -40, 11],
    [-46, 12, -48, 18, -43, 21],
    [-12, 42, 42, 28, 43, -36],
    [43, -41, 43, -44, 41, -48],
    [38, -50, 32, -49, 31, -42],
  ],
};
const MANGO: Outline = {
  from: [7, -34],
  curves: [
    [-14, -42, -45, -20, -47, 9],
    [-48, 31, -30, 42, -8, 38],
    [20, 33, 46, 14, 44, -12],
    [42, -31, 23, -39, 7, -34],
    [7, -40, 9, -44, 13, -48],
  ],
};
// Three circles in a row, each touching the next: the wave and its mirror.
const R = 21;
const K = R * 0.5523;
const CIRCLES: Outline = {
  from: [0, -R],
  curves: [
    [-K, -R, -R, -K, -R, 0],
    [-R, K, -2 * R + K, R, -2 * R, R],
    [-2 * R - K, R, -3 * R, K, -3 * R, 0],
    [-3 * R, -K, -2 * R - K, -R, -2 * R, -R],
    [-2 * R + K, -R, -R, -K, -R, 0],
    [-R, K, -K, R, 0, R],
    [K, R, R, K, R, 0],
    [R, -K, 2 * R - K, -R, 2 * R, -R],
    [2 * R + K, -R, 3 * R, -K, 3 * R, 0],
    [3 * R, K, 2 * R + K, R, 2 * R, R],
    [2 * R - K, R, R, K, R, 0],
    [R, -K, K, -R, 0, -R],
  ],
};

/** SHAPE_POINTS points, evenly spaced along the line: x, y, x, y, ... */
function trace({ from, curves }: Outline): number[] {
  const fine: [number, number][] = [from];
  for (const [ax, ay, bx, by, x, y] of curves) {
    const [sx, sy] = fine[fine.length - 1];
    for (let i = 1; i <= 40; i++) {
      const t = i / 40;
      const u = 1 - t;
      fine.push([u * u * u * sx + 3 * u * u * t * ax + 3 * u * t * t * bx + t * t * t * x, u * u * u * sy + 3 * u * u * t * ay + 3 * u * t * t * by + t * t * t * y]);
    }
  }
  const at = [0];
  for (let i = 1; i < fine.length; i++) at.push(at[i - 1] + Math.hypot(fine[i][0] - fine[i - 1][0], fine[i][1] - fine[i - 1][1]));
  const points: number[] = [];
  let i = 1;
  for (let n = 0; n < SHAPE_POINTS; n++) {
    const want = (at[at.length - 1] * n) / (SHAPE_POINTS - 1);
    while (i < fine.length - 1 && at[i] < want) i++;
    const t = Math.min(1, (want - at[i - 1]) / (at[i] - at[i - 1] || 1));
    points.push(fine[i - 1][0] + (fine[i][0] - fine[i - 1][0]) * t, fine[i - 1][1] + (fine[i][1] - fine[i - 1][1]) * t);
  }
  return points;
}

export const SHAPES = { circles: trace(CIRCLES), apple: trace(APPLE), banana: trace(BANANA), mango: trace(MANGO) };

/** Leaves, as two curves from where they grow out of the stem:
 *  the start, then x, y, x, y, ... of each curve. */
export const LEAVES = {
  apple: [4, -36, 9, -49, 22, -52, 31, -48, 28, -37, 15, -32, 4, -36],
  mango: [10, -43, 20, -57, 36, -56, 47, -48, 38, -38, 22, -36, 10, -43],
};
