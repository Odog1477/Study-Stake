// Day/night lighting rig: hemisphere fill + one directional "sun/moon" that
// casts the only real-time shadows. Lamps add their own point lights at night.
import { useEffect, useRef } from 'react';
import type { DirectionalLight } from 'three';

import { invalidate } from './fiber';

export function Lighting({ night, shadows, shadowMapSize }: { night: boolean; shadows: boolean; shadowMapSize: number }) {
  const sun = useRef<DirectionalLight>(null);

  useEffect(() => {
    const s = sun.current;
    if (!s) return;
    s.shadow.mapSize.set(shadowMapSize || 512, shadowMapSize || 512);
    const cam = s.shadow.camera;
    cam.left = -5;
    cam.right = 5;
    cam.top = 5;
    cam.bottom = -5;
    cam.near = 0.5;
    cam.far = 30;
    cam.updateProjectionMatrix();
    s.shadow.bias = -0.0005;
    s.shadow.normalBias = 0.02;
    s.shadow.radius = 4;
    s.shadow.map?.dispose();
    s.shadow.map = null;
    invalidate();
  }, [shadowMapSize]);

  return (
    <>
      <color attach="background" args={[night ? '#0D1A13' : '#14251B']} />
      <hemisphereLight args={[night ? '#5A6E9A' : '#FFF4E0', night ? '#2A1E16' : '#7A5A40', night ? 0.35 : 1.15]} />
      <ambientLight intensity={night ? 0.12 : 0.25} />
      <directionalLight
        ref={sun}
        // Sun enters through the window side; moonlight is cooler and dimmer.
        position={night ? [4, 7, 6] : [6, 9, 3]}
        color={night ? '#9DB2E0' : '#FFE6BF'}
        intensity={night ? 0.35 : 2.1}
        castShadow={shadows}
      />
    </>
  );
}
