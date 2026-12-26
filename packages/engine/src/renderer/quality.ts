import type { Quality, Tier } from "../api";

const TIERS: Record<Tier, Omit<Quality, "tier">> = {
  // Sharp surfaces and soft shadows before effects of the screen: resolution.ts takes pixels away where they are too many.
  phone: {
    renderScale: 0.75,
    shadowSize: 1024,
    ao: false,
    reflections: false,
    volumetrics: false,
    taa: true,
    maxParticles: 8_192,
  },
  low: {
    renderScale: 0.6,
    shadowSize: 2048,
    ao: false,
    reflections: false,
    volumetrics: false,
    taa: true,
    maxParticles: 8_192,
  },
  medium: {
    renderScale: 0.75,
    shadowSize: 2048,
    ao: true,
    reflections: true,
    volumetrics: false,
    taa: true,
    maxParticles: 32_768,
  },
  high: {
    renderScale: 1,
    shadowSize: 4096,
    ao: true,
    reflections: true,
    volumetrics: true,
    taa: true,
    maxParticles: 65_536,
  },
  ultra: {
    renderScale: 1,
    shadowSize: 8192,
    ao: true,
    reflections: true,
    volumetrics: true,
    taa: true,
    maxParticles: 131_072,
  },
};

export const qualityFor = (tier: Tier): Quality => ({ tier, ...TIERS[tier] });
