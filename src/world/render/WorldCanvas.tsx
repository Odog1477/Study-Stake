// Native (iOS/Android) canvas. expo-gl renders at the native pixel ratio, so
// to lower the resolution we render into a smaller view and scale it up.
// Touch coordinates stay in the inner view's own space, so raycasting is
// unaffected. Web uses WorldCanvas.web.tsx.
import { Canvas } from './fiber';
import { useState, type ReactNode } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';

export interface WorldCanvasProps {
  children: ReactNode;
  renderScale: number;
  shadows: boolean;
  frameloop: 'always' | 'demand' | 'never';
  onCreated?: Parameters<typeof Canvas>[0]['onCreated'];
}

export function WorldCanvas({ children, renderScale, shadows, frameloop, onCreated }: WorldCanvasProps) {
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const onLayout = (e: LayoutChangeEvent) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });
  const s = Math.max(1, renderScale);

  return (
    <View style={{ flex: 1, overflow: 'hidden' }} onLayout={onLayout}>
      {size && (
        <View
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: size.w / s,
            height: size.h / s,
            transform: [{ translateX: (size.w - size.w / s) / 2 }, { translateY: (size.h - size.h / s) / 2 }, { scale: s }],
          }}>
          <Canvas
            orthographic
            shadows={shadows ? 'soft' : false}
            frameloop={frameloop}
            camera={{ position: [10, 10, 10], near: 0.1, far: 100, zoom: 40 }}
            onCreated={onCreated}>
            {children}
          </Canvas>
        </View>
      )}
    </View>
  );
}
