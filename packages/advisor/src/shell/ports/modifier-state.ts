/** The OS's own key state, not the hook's tracked flags: a key-up the hook missed still reads up. */
export interface ModifierStatePort {
  isCtrlDown(): boolean;
}
