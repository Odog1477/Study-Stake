// Phase 0 lab scene: composes the test room, lighting, camera, walker and the
// performance probe. Pure presentation — no Supabase, no app state.
import { Suspense, useEffect, useState } from 'react';

import { clampToRoom, STARTER_ROOM } from '../core/grid';
import type { QualitySettings } from '../core/quality';
import type { ThreeEvent } from '../render/fiber';
import { IsoCamera, type CameraRig } from '../render/IsoCamera';
import { Lighting } from '../render/Lighting';
import { PerfProbe, type PerfSample } from '../render/PerfProbe';
import { TestWalker, type WalkTarget } from '../render/TestWalker';
import { LAB_FIT_WIDTH, LabRoom } from './LabRoom';

interface Props {
  rig: CameraRig;
  night: boolean;
  quality: QualitySettings;
  onSample: (s: PerfSample) => void;
  onLoaded?: () => void;
}

function Loaded({ onLoaded }: { onLoaded?: () => void }) {
  // Mounts only after everything inside the Suspense boundary has loaded.
  useEffect(() => {
    onLoaded?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}

export function LabScene({ rig, night, quality, onSample, onLoaded }: Props) {
  const [target, setTarget] = useState<WalkTarget>({ x: 0.4, z: 1.6 });

  const onFloorTap = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    setTarget(clampToRoom(STARTER_ROOM, e.point.x, e.point.z));
  };

  return (
    <>
      <IsoCamera rig={rig} fitWidth={LAB_FIT_WIDTH} />
      <Lighting night={night} shadows={quality.shadows} shadowMapSize={quality.shadowMapSize} />
      <Suspense fallback={null}>
        <LabRoom night={night} onFloorTap={onFloorTap} onDeskTap={() => setTarget({ x: 1.5, z: -1.4 })} />
        <Loaded onLoaded={onLoaded} />
      </Suspense>
      <TestWalker target={target} />
      <PerfProbe onSample={onSample} />
    </>
  );
}
