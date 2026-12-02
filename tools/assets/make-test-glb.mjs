// Phase 0 only: generates a small test model (a potted monstera) as a real
// .glb file, so the app exercises the same GLB loading path that Blender
// exports will use later. Run: node tools/assets/make-test-glb.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';

// GLTFExporter needs FileReader in binary mode; Node has Blob but not FileReader.
globalThis.FileReader = class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((b) => {
      this.result = b;
      this.onloadend?.();
    });
  }
  readAsDataURL(blob) {
    blob.arrayBuffer().then((b) => {
      this.result = `data:${blob.type};base64,${Buffer.from(b).toString('base64')}`;
      this.onloadend?.();
    });
  }
};

const mat = (hex, roughness = 0.8) => new THREE.MeshStandardMaterial({ color: hex, roughness, metalness: 0 });
const root = new THREE.Group();
root.name = 'plant_monstera';

// Terracotta pot: lathe profile with a rolled rim.
const pts = [
  [0, 0], [0.13, 0], [0.15, 0.02], [0.17, 0.24], [0.19, 0.25], [0.19, 0.29], [0.17, 0.3], [0.165, 0.27], [0, 0.27],
].map(([x, y]) => new THREE.Vector2(x, y));
const pot = new THREE.Mesh(new THREE.LatheGeometry(pts, 28), mat('#C9785B', 0.9));
pot.name = 'pot';
root.add(pot);

const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.162, 0.162, 0.01, 24), mat('#4A3426', 1));
soil.position.y = 0.272;
root.add(soil);

// Leaves: a heart-ish shape, extruded thin, on curved stems.
const leafShape = new THREE.Shape();
leafShape.moveTo(0, 0);
leafShape.bezierCurveTo(0.09, 0.02, 0.13, 0.12, 0.07, 0.2);
leafShape.bezierCurveTo(0.04, 0.24, 0.01, 0.22, 0, 0.19);
leafShape.bezierCurveTo(-0.01, 0.22, -0.04, 0.24, -0.07, 0.2);
leafShape.bezierCurveTo(-0.13, 0.12, -0.09, 0.02, 0, 0);
const leafGeo = new THREE.ExtrudeGeometry(leafShape, { depth: 0.006, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.003, bevelSegments: 2, curveSegments: 10 });
const leafMats = [mat('#4F7F45', 0.6), mat('#6F9A5B', 0.6), mat('#5E8C4F', 0.6)];
const stemMat = mat('#5E7F3E', 0.7);

const LEAVES = 9;
for (let i = 0; i < LEAVES; i++) {
  const a = (i / LEAVES) * Math.PI * 2 + (i % 2) * 0.3;
  const h = 0.32 + (i % 3) * 0.09;
  const out = 0.12 + (i % 2) * 0.06;
  const curve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0, 0.27, 0),
    new THREE.Vector3(Math.cos(a) * out * 0.3, h, Math.sin(a) * out * 0.3),
    new THREE.Vector3(Math.cos(a) * out, h + 0.05, Math.sin(a) * out),
  );
  const stem = new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.006, 5), stemMat);
  root.add(stem);
  const leaf = new THREE.Mesh(leafGeo, leafMats[i % 3]);
  leaf.position.copy(curve.getPoint(1));
  leaf.rotation.set(-0.9 + (i % 3) * 0.15, -a + Math.PI / 2, 0, 'YXZ');
  leaf.scale.setScalar(1 + (i % 3) * 0.15);
  root.add(leaf);
}

const exporter = new GLTFExporter();
const glb = await exporter.parseAsync(root, { binary: true });
mkdirSync('assets/world/models', { recursive: true });
writeFileSync('assets/world/models/test_plant.glb', Buffer.from(glb));
console.log('wrote assets/world/models/test_plant.glb', glb.byteLength, 'bytes');
