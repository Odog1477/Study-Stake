// Phase 0 test room. Built from code to measure rendering cost with a
// realistic amount of furniture — NOT the final art (Phase 1 replaces it with
// Blender assets). Exercises: rounded geometry, shared materials, instancing,
// one GLB model, emissive lamps, day/night lighting and shadows.
import { useLayoutEffect, useRef } from 'react';
import { Color, InstancedMesh, Object3D } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

import { mat, WORLD } from '../assets/materials';
import { roomExtent, STARTER_ROOM } from '../core/grid';
import { Model } from '../render/Model';
import type { ThreeEvent } from '../render/fiber';

type V3 = [number, number, number];

const geoCache = new Map<string, RoundedBoxGeometry>();
function rbox(w: number, h: number, d: number, r = 0.03) {
  const key = `${w}|${h}|${d}|${r}`;
  let g = geoCache.get(key);
  if (!g) {
    g = new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2, h / 2, d / 2));
    geoCache.set(key, g);
  }
  return g;
}

function Box({ size, pos, color, r, rotY = 0, shadow = true, emissive }: { size: V3; pos: V3; color: string; r?: number; rotY?: number; shadow?: boolean; emissive?: number }) {
  return (
    <mesh
      geometry={rbox(size[0], size[1], size[2], r)}
      material={mat(color, emissive ? { emissive: color, emissiveIntensity: emissive } : {})}
      position={pos}
      rotation-y={rotY}
      castShadow={shadow}
      receiveShadow
    />
  );
}

const { w: W, d: D } = roomExtent(STARTER_ROOM);
const WALL_H = 2.7;
const WALL_T = 0.2;

function Floor({ onTap }: { onTap?: (e: ThreeEvent<MouseEvent>) => void }) {
  // Planks as one instanced mesh with per-plank colour variation.
  const ref = useRef<InstancedMesh>(null);
  const PLANKS = 24;
  const plankW = W / PLANKS;
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new Object3D();
    const c = new Color();
    for (let i = 0; i < PLANKS; i++) {
      o.position.set(-W / 2 + plankW * (i + 0.5), -0.02, 0);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      c.set(i % 3 === 0 ? WORLD.oak : i % 3 === 1 ? WORLD.oakLight : '#B07C52');
      m.setColorAt(i, c);
    }
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [plankW]);

  return (
    <group>
      {/* Plinth the room sits on, with a darker edge like a diorama base. */}
      <Box size={[W + 0.3, 0.3, D + 0.3]} pos={[0, -0.19, 0]} color={WORLD.walnut} r={0.06} shadow={false} />
      <instancedMesh ref={ref} args={[rbox(plankW - 0.012, 0.04, D, 0.008), mat('#ffffff', { roughness: 0.75 }), PLANKS]} receiveShadow onClick={onTap} />
    </group>
  );
}

function Walls({ night }: { night: boolean }) {
  return (
    <group>
      {/* Back-left wall (x = -W/2) and back-right wall (z = -D/2), plaster above sage wainscot. */}
      <Box size={[WALL_T, WALL_H, D + WALL_T]} pos={[-W / 2 - WALL_T / 2, WALL_H / 2 - 0.04, -WALL_T / 2]} color={WORLD.plaster} r={0.05} />
      <Box size={[W, WALL_H, WALL_T]} pos={[0, WALL_H / 2 - 0.04, -D / 2 - WALL_T / 2]} color={WORLD.plaster} r={0.05} />
      <Box size={[0.03, 0.95, D]} pos={[-W / 2 + 0.015, 0.47, 0]} color={WORLD.sage} r={0.01} />
      <Box size={[W, 0.95, 0.03]} pos={[0, 0.47, -D / 2 + 0.015]} color={WORLD.sage} r={0.01} />
      <Box size={[0.05, 0.06, D]} pos={[-W / 2 + 0.03, 0.97, 0]} color={WORLD.cream} r={0.02} />
      <Box size={[W, 0.06, 0.05]} pos={[0, 0.97, -D / 2 + 0.03]} color={WORLD.cream} r={0.02} />

      {/* Window on the right wall: frame, glass (sky by day, deep blue by night), sill, curtains. */}
      <group position={[0.9, 1.65, -D / 2 + 0.02]}>
        <Box size={[1.5, 1.2, 0.08]} pos={[0, 0, 0]} color={WORLD.ivory} r={0.04} />
        <mesh position={[0, 0, 0.045]}>
          <planeGeometry args={[1.32, 1.02]} />
          <meshBasicMaterial color={night ? '#1A2540' : '#BFD8E6'} />
        </mesh>
        <Box size={[0.05, 1.02, 0.04]} pos={[0, 0, 0.06]} color={WORLD.ivory} r={0.015} />
        <Box size={[1.32, 0.05, 0.04]} pos={[0, 0.05, 0.06]} color={WORLD.ivory} r={0.015} />
        {night && (
          <mesh position={[0.35, 0.25, 0.05]}>
            <circleGeometry args={[0.09, 20]} />
            <meshBasicMaterial color="#F4EBD0" />
          </mesh>
        )}
        <Box size={[1.7, 0.06, 0.22]} pos={[0, -0.63, 0.1]} color={WORLD.ivory} r={0.02} />
        <Box size={[0.28, 1.5, 0.08]} pos={[-0.88, -0.05, 0.16]} color={WORLD.terracotta} r={0.04} />
        <Box size={[0.28, 1.5, 0.08]} pos={[0.88, -0.05, 0.16]} color={WORLD.terracotta} r={0.04} />
        <Box size={[1.95, 0.04, 0.04]} pos={[0, 0.72, 0.18]} color={WORLD.walnut} r={0.02} />
      </group>

      {/* Framed prints on the left wall. */}
      <group position={[-W / 2 + 0.04, 1.75, 0.6]} rotation-y={Math.PI / 2}>
        <Box size={[0.5, 0.65, 0.04]} pos={[0, 0, 0]} color={WORLD.walnut} r={0.015} />
        <Box size={[0.4, 0.55, 0.02]} pos={[0, 0, 0.02]} color={WORLD.sky} r={0.01} shadow={false} />
        <Box size={[0.36, 0.36, 0.04]} pos={[0.6, -0.1, 0]} color={WORLD.oak} r={0.015} />
        <Box size={[0.28, 0.28, 0.02]} pos={[0.6, -0.1, 0.02]} color={WORLD.terracotta} r={0.01} shadow={false} />
      </group>
    </group>
  );
}

// Deterministic book layout (same every launch): ~60 books over 4 shelves.
function makeBooks() {
  const palette = [WORLD.forest, WORLD.terracotta, WORLD.cream, WORLD.golden, WORLD.sky, WORLD.walnut, WORLD.sage, '#7A4E6E'];
  const out: { x: number; y: number; h: number; t: number; c: string; tilt: number }[] = [];
  const hash = (n: number) => {
    const v = Math.sin(n * 12.9898 + 7.233) * 43758.5453;
    return v - Math.floor(v);
  };
  let n = 0;
  for (let shelf = 0; shelf < 4; shelf++) {
    let x = -0.5;
    while (x < 0.48) {
      n += 5;
      const t = 0.04 + hash(n) * 0.04;
      if (hash(n + 1) < 0.12) {
        x += 0.08;
        continue;
      }
      out.push({ x: x + t / 2, y: 0.2 + shelf * 0.48, h: 0.26 + hash(n + 2) * 0.12, t, c: palette[Math.floor(hash(n + 3) * palette.length)], tilt: hash(n + 4) < 0.08 ? 0.25 : 0 });
      x += t + 0.004;
    }
  }
  return out;
}

const BOOKS = makeBooks();

function Bookshelf() {
  // ~60 books in a single instanced draw call.
  const ref = useRef<InstancedMesh>(null);
  const books = BOOKS;

  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new Object3D();
    const c = new Color();
    books.forEach((b, i) => {
      o.position.set(b.x, b.y + b.h / 2, 0);
      o.rotation.set(0, 0, b.tilt);
      o.scale.set(b.t, b.h, 0.22);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, c.set(b.c));
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [books]);

  return (
    <group position={[-W / 2 + 0.22, 0, -1.1]} rotation-y={Math.PI / 2}>
      {/* Open frame: back panel, two sides and a crown, so the books are visible. */}
      <Box size={[1.12, 2.0, 0.04]} pos={[0, 1.0, -0.17]} color={WORLD.walnutDark} r={0.01} shadow={false} />
      <Box size={[0.05, 2.08, 0.38]} pos={[-0.575, 1.04, 0]} color={WORLD.walnut} r={0.02} />
      <Box size={[0.05, 2.08, 0.38]} pos={[0.575, 1.04, 0]} color={WORLD.walnut} r={0.02} />
      <Box size={[1.24, 0.06, 0.42]} pos={[0, 2.08, 0]} color={WORLD.walnut} r={0.025} />
      {[0, 1, 2, 3, 4].map((i) => (
        <Box key={i} size={[1.1, 0.04, 0.32]} pos={[0, 0.18 + i * 0.48, 0.02]} color={WORLD.oak} r={0.01} />
      ))}
      <instancedMesh ref={ref} args={[rbox(1, 1, 1, 0.08), mat('#ffffff', { roughness: 0.7 }), books.length]} position={[0, 0, 0.04]} castShadow />
    </group>
  );
}

function Desk({ night, onTap }: { night: boolean; onTap?: () => void }) {
  return (
    <group position={[1.6, 0, -D / 2 + 0.55]} onClick={(e) => (e.stopPropagation(), onTap?.())}>
      <Box size={[1.5, 0.06, 0.7]} pos={[0, 0.76, 0]} color={WORLD.oak} r={0.025} />
      {[-0.68, 0.68].map((x) => (
        <Box key={x} size={[0.06, 0.74, 0.62]} pos={[x, 0.37, 0]} color={WORLD.oakLight} r={0.02} />
      ))}
      <Box size={[0.45, 0.22, 0.62]} pos={[0.42, 0.61, 0]} color={WORLD.oakLight} r={0.02} />
      <Box size={[0.4, 0.02, 0.01]} pos={[0.42, 0.62, 0.315]} color={WORLD.walnut} r={0.005} shadow={false} />
      {/* Open book, mug, laptop. */}
      <Box size={[0.44, 0.025, 0.3]} pos={[-0.2, 0.8, 0.12]} color={WORLD.ivory} r={0.01} />
      <Box size={[0.02, 0.03, 0.3]} pos={[-0.2, 0.81, 0.12]} color={WORLD.cream} r={0.005} shadow={false} />
      <mesh position={[0.25, 0.84, 0.18]} castShadow material={mat(WORLD.terracotta)}>
        <cylinderGeometry args={[0.045, 0.04, 0.1, 16]} />
      </mesh>
      <Box size={[0.42, 0.02, 0.3]} pos={[0.32, 0.8, -0.12]} color="#8B8F98" r={0.01} />
      <Box size={[0.42, 0.28, 0.015]} pos={[0.32, 0.94, -0.27]} color="#8B8F98" r={0.01} />
      <Box size={[0.38, 0.24, 0.01]} pos={[0.32, 0.94, -0.26]} color={night ? '#9FC3D9' : '#2E3A44'} r={0.004} shadow={false} emissive={night ? 0.8 : 0} />
      {/* Desk lamp. */}
      <group position={[-0.58, 0.79, -0.18]}>
        <mesh castShadow material={mat(WORLD.forest)}>
          <cylinderGeometry args={[0.08, 0.09, 0.03, 18]} />
        </mesh>
        <mesh position={[0, 0.2, 0]} castShadow material={mat(WORLD.forest)}>
          <cylinderGeometry args={[0.012, 0.012, 0.4, 8]} />
        </mesh>
        <mesh position={[0.05, 0.4, 0.04]} rotation={[0.5, 0, -0.4]} castShadow material={mat(WORLD.golden)}>
          <coneGeometry args={[0.11, 0.14, 20, 1, true]} />
        </mesh>
        <mesh position={[0.06, 0.37, 0.05]} material={mat('#FFE2A8', { emissive: '#FFD58A', emissiveIntensity: night ? 2.5 : 0.3 })}>
          <sphereGeometry args={[0.035, 12, 10]} />
        </mesh>
        {night && <pointLight position={[0.1, 0.3, 0.12]} color="#FFC977" intensity={2.2} distance={3.2} decay={1.6} />}
      </group>
      {/* Chair. */}
      <group position={[-0.1, 0, 0.62]}>
        <Box size={[0.48, 0.07, 0.46]} pos={[0, 0.46, 0]} color={WORLD.cream} r={0.03} />
        <Box size={[0.46, 0.5, 0.06]} pos={[0, 0.75, 0.2]} color={WORLD.oak} r={0.03} />
        {[[-0.2, -0.18], [0.2, -0.18], [-0.2, 0.18], [0.2, 0.18]].map(([x, z]) => (
          <Box key={`${x}${z}`} size={[0.04, 0.44, 0.04]} pos={[x, 0.22, z]} color={WORLD.oak} r={0.015} />
        ))}
      </group>
    </group>
  );
}

function Bed() {
  return (
    <group position={[-W / 2 + 1.15, 0, 1.25]}>
      <Box size={[1.6, 0.32, 2.15]} pos={[0, 0.2, 0]} color={WORLD.oak} r={0.05} />
      <Box size={[1.5, 0.22, 2.0]} pos={[0, 0.46, 0.02]} color={WORLD.ivory} r={0.08} />
      <Box size={[1.56, 0.08, 1.3]} pos={[0, 0.58, 0.38]} color={WORLD.terracotta} r={0.06} />
      <Box size={[1.6, 0.06, 0.3]} pos={[0, 0.6, 1.05]} color={WORLD.terracotta} r={0.03} />
      <Box size={[0.08, 0.9, 1.6]} pos={[-0.8, 0.6, 0]} color={WORLD.walnut} r={0.04} rotY={Math.PI / 2} />
      <Box size={[0.6, 0.16, 0.36]} pos={[-0.36, 0.64, -0.72]} color={WORLD.cream} r={0.08} />
      <Box size={[0.6, 0.16, 0.36]} pos={[0.36, 0.64, -0.72]} color={WORLD.cream} r={0.08} />
      <Box size={[0.4, 0.14, 0.3]} pos={[0.05, 0.7, -0.5]} color={WORLD.sage} r={0.07} />
      {/* Bedside table with candle. */}
      <group position={[1.15, 0, -0.75]}>
        <Box size={[0.5, 0.5, 0.45]} pos={[0, 0.25, 0]} color={WORLD.oakLight} r={0.03} />
        <Box size={[0.4, 0.015, 0.01]} pos={[0, 0.32, 0.226]} color={WORLD.walnut} r={0.005} shadow={false} />
        <mesh position={[0, 0.56, 0]} material={mat(WORLD.ivory)} castShadow>
          <cylinderGeometry args={[0.05, 0.05, 0.12, 14]} />
        </mesh>
      </group>
    </group>
  );
}

function Rug() {
  return (
    <group position={[0.4, 0.005, 0.7]}>
      <mesh receiveShadow material={mat(WORLD.terracotta, { roughness: 1 })}>
        <cylinderGeometry args={[1.15, 1.15, 0.02, 40]} />
      </mesh>
      <mesh position={[0, 0.006, 0]} receiveShadow material={mat(WORLD.cream, { roughness: 1 })}>
        <cylinderGeometry args={[0.9, 0.9, 0.02, 40]} />
      </mesh>
      <mesh position={[0, 0.012, 0]} receiveShadow material={mat(WORLD.golden, { roughness: 1 })}>
        <cylinderGeometry args={[0.55, 0.55, 0.02, 40]} />
      </mesh>
    </group>
  );
}

function FloorLamp({ night }: { night: boolean }) {
  return (
    <group position={[2.45, 0, 0.9]}>
      <mesh position={[0, 0.02, 0]} material={mat(WORLD.walnut)} castShadow>
        <cylinderGeometry args={[0.16, 0.18, 0.04, 20]} />
      </mesh>
      <mesh position={[0, 0.75, 0]} material={mat(WORLD.walnut)} castShadow>
        <cylinderGeometry args={[0.015, 0.015, 1.45, 8]} />
      </mesh>
      <mesh position={[0, 1.5, 0]} material={mat(night ? '#FFE9C2' : WORLD.cream, { emissive: '#FFD9A0', emissiveIntensity: night ? 1.4 : 0 })} castShadow>
        <cylinderGeometry args={[0.16, 0.24, 0.3, 24, 1, true]} />
      </mesh>
      {night && <pointLight position={[0, 1.35, 0]} color="#FFC37A" intensity={3} distance={4.5} decay={1.4} />}
    </group>
  );
}

export function LabRoom({ night, onFloorTap, onDeskTap }: { night: boolean; onFloorTap?: (e: ThreeEvent<MouseEvent>) => void; onDeskTap?: () => void }) {
  return (
    <group>
      <Floor onTap={onFloorTap} />
      <Walls night={night} />
      <Rug />
      <Bookshelf />
      <Bed />
      <Desk night={night} onTap={onDeskTap} />
      <FloorLamp night={night} />
      <Model id="test_plant" position={[2.5, 0, -D / 2 + 0.35]} scale={1.6} />
      <Model id="test_plant" position={[-W / 2 + 0.4, 0, -D / 2 + 0.4]} scale={2.2} rotationY={1.2} />
      <Model id="test_plant" position={[0.2, 1.02, -D / 2 + 0.12]} scale={0.8} rotationY={2} />
    </group>
  );
}

export const LAB_FIT_WIDTH = Math.hypot(W, D) + 1.2;
