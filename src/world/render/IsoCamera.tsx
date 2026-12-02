// Isometric orthographic camera: fixed 45° azimuth / 35.26° elevation,
// auto-fits the room to the screen, eases towards the requested zoom and pan.
// UI code drives it through a CameraRig object instead of React state, so
// pinch gestures don't re-render the scene.
import { invalidate, useFrame, useThree } from './fiber';
import { useEffect } from 'react';
import type { OrthographicCamera } from 'three';

export class CameraRig {
  /** 1 = whole room fits. */
  zoom = 1;
  /** Pan offset in world units on the floor plane. */
  panX = 0;
  panZ = 0;

  constructor(readonly maxZoom = 2.2) {}

  /** Set zoom and pan; pan is limited to how far the room extends past the screen. */
  set(zoom: number, panX = this.panX, panZ = this.panZ) {
    this.zoom = Math.min(this.maxZoom, Math.max(1, zoom));
    const limit = 2.2 * (this.zoom - 1);
    this.panX = Math.max(-limit, Math.min(limit, panX));
    this.panZ = Math.max(-limit, Math.min(limit, panZ));
    invalidate();
  }
}

const DIST = 20;
const ISO = DIST / Math.sqrt(3);

interface Props {
  rig: CameraRig;
  /** World-space width that must fit on screen at zoom 1 (room diagonal + margin). */
  fitWidth: number;
  /** Height of the room's centre of interest. */
  targetY?: number;
}

export function IsoCamera({ rig, fitWidth, targetY = 0.9 }: Props) {
  const size = useThree((s) => s.size);

  useEffect(() => {
    invalidate();
  }, [size.width, size.height]);

  useFrame((state, dt) => {
    // R3F convention: mutate the camera through the frame state, not a hook value.
    const camera = state.camera as OrthographicCamera;
    // Fit the room's width; on tall phones width is the constraint.
    const base = Math.min(size.width / fitWidth, size.height / (fitWidth * 0.95));
    const wantZoom = base * rig.zoom;
    const k = 1 - Math.exp(-dt * 12);
    const tx = rig.panX;
    const tz = rig.panZ;
    const cx = camera.position.x - ISO;
    const cz = camera.position.z - ISO;
    const nx = cx + (tx - cx) * k;
    const nz = cz + (tz - cz) * k;
    const nZoom = camera.zoom + (wantZoom - camera.zoom) * k;

    camera.position.set(nx + ISO, targetY + ISO, nz + ISO);
    camera.lookAt(nx, targetY, nz);
    camera.zoom = nZoom;
    camera.updateProjectionMatrix();

    const moving = Math.abs(wantZoom - nZoom) > 0.01 || Math.abs(tx - nx) > 0.001 || Math.abs(tz - nz) > 0.001;
    if (moving) invalidate();
  });

  return null;
}
