import type { Rgb } from "@vektor/engine";

/** `#rrggbb` as the engine wants colours: linear. */
export const linear = (hex: string): Rgb => {
  const c = [1, 3, 5].map((i) => {
    const v = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return c as unknown as Rgb;
};
