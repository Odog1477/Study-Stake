// Phase 0 stand-in for the avatar: a simple figure that walks to a tapped
// point, turns to face its direction and bobs while walking. It only tests
// tap-to-move, per-frame animation and on-demand rendering. Phase 2 replaces
// it with the rigged character.
import { useRef } from 'react';
import { type Group, MathUtils } from 'three';

import { mat, WORLD } from '../assets/materials';
import { invalidate, useFrame } from './fiber';

export interface WalkTarget {
  x: number;
  z: number;
}

const SPEED = 1.3;

export function TestWalker({ target }: { target: WalkTarget }) {
  const root = useRef<Group>(null);
  const body = useRef<Group>(null);
  const t = useRef(0);

  useFrame((_, dt) => {
    const g = root.current;
    const b = body.current;
    if (!g || !b) return;
    const dx = target.x - g.position.x;
    const dz = target.z - g.position.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.02) {
      const step = Math.min(dist, SPEED * dt);
      g.position.x += (dx / dist) * step;
      g.position.z += (dz / dist) * step;
      const want = Math.atan2(dx, dz);
      let diff = want - g.rotation.y;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      g.rotation.y += diff * Math.min(1, dt * 10);
      t.current += dt * 9;
      b.position.y = Math.abs(Math.sin(t.current)) * 0.05;
      b.rotation.z = Math.sin(t.current) * 0.06;
      invalidate();
    } else {
      // Gentle idle breathing; keep rendering only while it's settling.
      b.position.y = MathUtils.lerp(b.position.y, 0, Math.min(1, dt * 8));
      b.rotation.z = MathUtils.lerp(b.rotation.z, 0, Math.min(1, dt * 8));
      if (Math.abs(b.position.y) > 0.001) invalidate();
    }
  });

  return (
    <group ref={root} position={[0.4, 0, 1.6]}>
      <group ref={body}>
        <mesh position={[0, 0.42, 0]} castShadow material={mat(WORLD.leaf)}>
          <capsuleGeometry args={[0.17, 0.32, 6, 14]} />
        </mesh>
        <mesh position={[0, 0.92, 0]} castShadow material={mat('#E8C4A0')}>
          <sphereGeometry args={[0.2, 20, 16]} />
        </mesh>
        <mesh position={[0, 0.99, -0.03]} castShadow material={mat(WORLD.walnut)}>
          <sphereGeometry args={[0.205, 20, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
        </mesh>
        {[-0.07, 0.07].map((x) => (
          <mesh key={x} position={[x, 0.93, 0.18]} material={mat(WORLD.ink)}>
            <sphereGeometry args={[0.025, 10, 8]} />
          </mesh>
        ))}
      </group>
      {/* Soft blob shadow so the figure stays grounded even with shadows off. */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.012, 0]} material={mat('#000000', { opacity: 0.18 })}>
        <circleGeometry args={[0.24, 20]} />
      </mesh>
    </group>
  );
}
