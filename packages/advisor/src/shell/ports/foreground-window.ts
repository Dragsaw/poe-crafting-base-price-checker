/** The image name of the foreground window's process, read without opening the process (AD-41). */
export interface ForegroundWindowPort {
  imageName(): string | undefined;
}
