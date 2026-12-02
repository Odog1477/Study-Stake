// Measures real rendering cost and reports it about once per second:
// frames per second, worst frame time, draw calls and triangles.
import { useRef } from 'react';
import { Vector2 } from 'three';

import { useFrame, useThree } from './fiber';

export interface PerfSample {
  fps: number;
  worstMs: number;
  calls: number;
  tris: number;
  width: number;
  height: number;
  pixelRatio: number;
}

export function PerfProbe({ onSample }: { onSample: (s: PerfSample) => void }) {
  const gl = useThree((s) => s.gl);
  const acc = useRef({ frames: 0, start: 0, worst: 0, last: 0 });

  useFrame(() => {
    const now = performance.now();
    const a = acc.current;
    if (!a.start) {
      a.start = now;
      a.last = now;
      return;
    }
    a.worst = Math.max(a.worst, now - a.last);
    a.last = now;
    a.frames++;
    if (now - a.start >= 1000) {
      const buf = gl.getDrawingBufferSize(new Vector2());
      onSample({
        fps: Math.round((a.frames * 1000) / (now - a.start)),
        worstMs: Math.round(a.worst),
        calls: gl.info.render.calls,
        tris: gl.info.render.triangles,
        width: buf.x,
        height: buf.y,
        pixelRatio: gl.getPixelRatio(),
      });
      a.frames = 0;
      a.start = now;
      a.worst = 0;
    }
  });
  return null;
}
