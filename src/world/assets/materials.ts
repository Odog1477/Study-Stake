// Shared material system. Materials are cached by their parameters so the
// whole scene uses a small, fixed set — fewer GPU state changes and draw-call
// batching opportunities. Every world object gets its look from here.
import { Color, MeshStandardMaterial } from 'three';

const cache = new Map<string, MeshStandardMaterial>();

export interface MatOpts {
  roughness?: number;
  emissive?: string;
  emissiveIntensity?: number;
  transparent?: boolean;
  opacity?: number;
}

export function mat(hex: string, o: MatOpts = {}) {
  const key = `${hex}|${o.roughness ?? 0.85}|${o.emissive ?? ''}|${o.emissiveIntensity ?? 0}|${o.opacity ?? 1}`;
  let m = cache.get(key);
  if (!m) {
    m = new MeshStandardMaterial({
      color: new Color(hex),
      roughness: o.roughness ?? 0.85,
      metalness: 0,
      emissiveIntensity: o.emissiveIntensity ?? 0,
      transparent: o.transparent ?? (o.opacity !== undefined && o.opacity < 1),
      opacity: o.opacity ?? 1,
    });
    if (o.emissive) m.emissive.set(o.emissive);
    cache.set(key, m);
  }
  return m;
}

/** World palette (Blueprint §2.1). Environments may use colours beyond the UI brand. */
export const WORLD = {
  oak: '#B9855A',
  oakLight: '#C99A6B',
  walnut: '#6B4A33',
  walnutDark: '#4E3424',
  cream: '#F3E7D3',
  ivory: '#F8F1E4',
  plaster: '#E9DCC6',
  sky: '#9DB7C9',
  terracotta: '#C9785B',
  golden: '#E7B75F',
  forest: '#24402F',
  sage: '#8FA388',
  leaf: '#6F9A5B',
  ink: '#2B2A33',
} as const;
