// Web canvas (browser preview). The DOM canvas supports a real dpr, so the
// render scale maps directly onto it.
import { Canvas } from './fiber.web';
import type { WorldCanvasProps } from './WorldCanvas';

export function WorldCanvas({ children, renderScale, shadows, frameloop, onCreated }: WorldCanvasProps) {
  const dpr = (typeof window !== 'undefined' ? window.devicePixelRatio : 1) / Math.max(1, renderScale);
  return (
    <Canvas
      orthographic
      dpr={[Math.max(1, dpr), Math.max(1, dpr)]}
      shadows={shadows ? 'soft' : false}
      frameloop={frameloop}
      camera={{ position: [10, 10, 10], near: 0.1, far: 100, zoom: 40 }}
      onCreated={onCreated}
      style={{ flex: 1 }}>
      {children}
    </Canvas>
  );
}
