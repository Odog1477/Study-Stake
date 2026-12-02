// Phase 0 — developer-only 3D test screen ("World lab").
// Measures real on-device performance of the 3D stack before we build on it.
// Reachable from Profile only in development builds.
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AppState, Pressable, View, type GestureResponderEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, T } from '@/components/ui';
import { color, font, radius, space } from '@/theme/tokens';
import { QUALITY, type QualityTier } from '@/world/core/quality';
import { invalidate } from '@/world/render/fiber';
import { CameraRig } from '@/world/render/IsoCamera';
import type { PerfSample } from '@/world/render/PerfProbe';
import { WorldCanvas } from '@/world/render/WorldCanvas';
import { LabScene } from '@/world/scenes/LabScene';

function Seg<T extends string>({ options, value, onChange }: { options: readonly { id: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <View style={{ flexDirection: 'row', backgroundColor: color.surface, borderRadius: radius.pill, padding: 3, borderWidth: 1, borderColor: color.border }}>
      {options.map((o) => {
        const on = o.id === value;
        return (
          <Pressable
            key={o.id}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.id)}
            style={{ flex: 1, paddingVertical: 8, borderRadius: radius.pill, alignItems: 'center', backgroundColor: on ? color.accentSoft : 'transparent' }}>
            <T variant="caption" numberOfLines={1} style={{ color: on ? color.accent : color.textSecondary, fontFamily: font.semibold }}>
              {o.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function WorldLab() {
  const insets = useSafeAreaInsets();
  const [rig] = useState(() => new CameraRig(2.2));
  const [tier, setTier] = useState<QualityTier>('medium');
  const [night, setNight] = useState(true);
  const [loop, setLoop] = useState<'always' | 'demand'>('always');
  const [appActive, setAppActive] = useState(true);
  const [perf, setPerf] = useState<PerfSample | null>(null);
  const [loadMs, setLoadMs] = useState<number | null>(null);
  const [mountedAt] = useState(() => Date.now());
  const quality = QUALITY[tier];

  // Stop rendering entirely while the app is in the background.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setAppActive(s === 'active'));
    return () => sub.remove();
  }, []);

  useEffect(() => {
    invalidate();
  }, [night]);

  // Two-finger pinch to zoom and drag to pan (one finger is reserved for tapping in the scene).
  const pinch = useRef<{ d: number; cx: number; cy: number; zoom: number; px: number; pz: number } | null>(null);
  const onTouchMove = (e: GestureResponderEvent) => {
    const t = e.nativeEvent.touches;
    if (t.length !== 2) {
      pinch.current = null;
      return;
    }
    const d = Math.hypot(t[0].pageX - t[1].pageX, t[0].pageY - t[1].pageY);
    const cx = (t[0].pageX + t[1].pageX) / 2;
    const cy = (t[0].pageY + t[1].pageY) / 2;
    if (!pinch.current) {
      pinch.current = { d, cx, cy, zoom: rig.zoom, px: rig.panX, pz: rig.panZ };
      return;
    }
    const p = pinch.current;
    const zoom = (p.zoom * d) / p.d;
    // Screen drag → floor plane (isometric: screen x maps to (x - z), screen y to (x + z)).
    const k = 0.012 / Math.max(1, zoom);
    const sx = (cx - p.cx) * k;
    const sy = (cy - p.cy) * k;
    rig.set(zoom, p.px - sx - sy, p.pz + sx - sy);
  };

  const zoomBy = (f: number) => rig.set(rig.zoom * f);

  const changeTier = (t: QualityTier) => {
    setTier(t);
    setPerf(null);
  };

  return (
    <View style={{ flex: 1, backgroundColor: color.bg }}>
      <View style={{ flex: 1 }} onTouchMove={onTouchMove} onTouchEnd={() => (pinch.current = null)}>
        {/* Remount on tier change so shadow settings and resolution apply cleanly. */}
        <WorldCanvas key={tier} renderScale={quality.renderScale} shadows={quality.shadows} frameloop={appActive ? loop : 'never'}>
          <LabScene rig={rig} night={night} quality={quality} onSample={setPerf} onLoaded={() => setLoadMs((v) => v ?? Date.now() - mountedAt)} />
        </WorldCanvas>
      </View>

      {/* Performance readout. */}
      <View pointerEvents="box-none" style={{ position: 'absolute', top: insets.top + space.sm, left: space.lg, right: space.lg, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={() => router.back()}
          style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: color.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: color.border }}>
          <Icon name="chevron-left" size={20} tint={color.text} />
        </Pressable>
        <View style={{ backgroundColor: 'rgba(13,26,19,0.86)', borderRadius: radius.md, padding: space.sm, borderWidth: 1, borderColor: color.border, minWidth: 170 }}>
          <T variant="label" style={{ color: perf && perf.fps < 30 ? color.danger : color.accent }}>
            {perf ? `${perf.fps} fps` : loop === 'demand' ? 'idle (no frames)' : 'measuring…'}
          </T>
          {perf && (
            <>
              <T variant="caption">worst frame {perf.worstMs} ms</T>
              <T variant="caption">{perf.calls} draw calls · {(perf.tris / 1000).toFixed(1)}k tris</T>
              <T variant="caption">{perf.width}×{perf.height} px</T>
            </>
          )}
          <T variant="caption">load {loadMs !== null ? `${loadMs} ms` : '…'}</T>
        </View>
      </View>

      {/* Controls. */}
      <View style={{ position: 'absolute', left: space.lg, right: space.lg, bottom: insets.bottom + space.md, gap: space.sm }}>
        <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center' }}>
          <View style={{ flex: 1 }}>
            <Seg options={[{ id: 'low', label: 'Low' }, { id: 'medium', label: 'Medium' }, { id: 'high', label: 'High' }] as const} value={tier} onChange={changeTier} />
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Zoom out" onPress={() => zoomBy(1 / 1.25)} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: color.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: color.border }}>
            <Icon name="minus" size={18} tint={color.text} />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Zoom in" onPress={() => zoomBy(1.25)} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: color.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: color.border }}>
            <Icon name="plus" size={18} tint={color.text} />
          </Pressable>
        </View>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <View style={{ flex: 1 }}>
            <Seg options={[{ id: 'day', label: 'Day' }, { id: 'night', label: 'Night' }] as const} value={night ? 'night' : 'day'} onChange={(v) => setNight(v === 'night')} />
          </View>
          <View style={{ flex: 1 }}>
            <Seg options={[{ id: 'always', label: 'Continuous' }, { id: 'demand', label: 'On demand' }] as const} value={loop} onChange={(v) => (setLoop(v), setPerf(null))} />
          </View>
        </View>
        <T variant="caption" style={{ textAlign: 'center', color: color.textMuted }}>
          Tap the floor to walk · tap the desk · pinch with two fingers to zoom
        </T>
      </View>
    </View>
  );
}
