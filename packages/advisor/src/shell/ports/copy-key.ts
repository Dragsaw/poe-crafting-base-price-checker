/** Sends the game's copy keystroke (GM-41) once. Only the tap handler calls it (AD-41). */
export interface CopyKeyPort {
  send(): void;
}
