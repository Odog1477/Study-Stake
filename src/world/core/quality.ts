// Graphics quality tiers. Pure data, no three.js — used by the renderer and settings.
//
// expo-gl always renders at the device's native pixel ratio (3x on most
// iPhones). `renderScale` shrinks the GL view and scales it back up with a
// transform, which lowers the effective resolution: effective = native / renderScale.

export type QualityTier = 'low' | 'medium' | 'high';

export interface QualitySettings {
  tier: QualityTier;
  renderScale: number;
  shadows: boolean;
  shadowMapSize: number;
  maxFps: number;
}

export const QUALITY: Record<QualityTier, QualitySettings> = {
  low: { tier: 'low', renderScale: 2, shadows: false, shadowMapSize: 0, maxFps: 30 },
  medium: { tier: 'medium', renderScale: 1.5, shadows: true, shadowMapSize: 1024, maxFps: 60 },
  high: { tier: 'high', renderScale: 1, shadows: true, shadowMapSize: 2048, maxFps: 60 },
};
