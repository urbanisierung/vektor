/** A container's file system: the volumes, and on top what was written into the container itself. */
import { Mounts } from "./volumes";

export class Rootfs extends Mounts {
  /** Gone with the container. */
  private readonly layer = new Map<string, string>();

  override read(path: string): string | undefined {
    return this.layer.get(path) ?? super.read(path);
  }

  override paths(): string[] {
    return [...super.paths(), ...this.layer.keys()];
  }

  /** False where the file system is read-only. */
  write(path: string, text: string): boolean {
    const point = this.points
      .filter((p) => path === p.path || path.startsWith(`${p.path}/`))
      .toSorted((a, b) => b.path.length - a.path.length)[0];
    if (!point) this.layer.set(path, text);
    else if (point.readOnly || !point.volume.disk) return false;
    else point.volume.disk[path.slice(point.path.length + 1)] = text;
    return true;
  }
}
