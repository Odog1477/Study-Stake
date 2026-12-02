// Renders a GLB from the asset manifest. The file is loaded and parsed once
// (useLoader caches by source); each <Model> gets a lightweight clone that
// shares geometry and materials with the original.
import { useMemo } from 'react';
import type { Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

import { ASSETS, type AssetId } from '../assets/manifest';
import { useLoader } from './fiber';

interface Props {
  id: AssetId;
  position?: [number, number, number];
  rotationY?: number;
  scale?: number;
  shadows?: boolean;
}

export function Model({ id, position, rotationY = 0, scale = 1, shadows = true }: Props) {
  // The native fiber entry patches three's loaders to resolve bundled module ids via expo-asset.
  const gltf = useLoader(GLTFLoader, ASSETS[id].source as unknown as string);
  const object = useMemo(() => {
    const o = gltf.scene.clone(true);
    o.traverse((c: Object3D) => {
      c.castShadow = shadows;
      c.receiveShadow = shadows;
    });
    return o;
  }, [gltf, shadows]);
  return <primitive object={object} position={position} rotation-y={rotationY} scale={scale} />;
}
