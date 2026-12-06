const GAME_IMAGE = /^pathofexile[\w-]*\.exe$/i;

/** Whether a process image name is the game's (AD-34's foreground gate). */
export function isGameImage(name: string): boolean {
  return GAME_IMAGE.test(name);
}
