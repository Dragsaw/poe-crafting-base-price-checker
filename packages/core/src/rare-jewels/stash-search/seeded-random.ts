/** Numbers from 0 to 1, the same for the same seed: no clock and no `Math.random` decides a text (AD-1, AD-53). */
export type SeededRandom = () => number;

/** The public-domain generator `mulberry32`. */
export function seededRandom(seed: number): SeededRandom {
  let state = Math.trunc(seed);
  return () => {
    state = Math.trunc(state + 0x6D_2B_79_F5);
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296;
  };
}
