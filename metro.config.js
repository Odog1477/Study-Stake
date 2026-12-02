// Expo's default Metro config, plus:
// 1. 3D model formats, so `require('./x.glb')` bundles the file as an asset
//    (used by src/world/assets/manifest.ts).
// 2. `three` always resolves to its ES module build. Its CommonJS entry
//    (three.cjs) calls Node's `process.emitWarning`, which doesn't exist on
//    iOS/Android and crashes the app. three.cjs only re-exports the module
//    build anyway, so this is the same code without the Node-only line.
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
config.resolver.assetExts.push('glb', 'gltf', 'bin');

const threeModule = path.join(__dirname, 'node_modules/three/build/three.module.js');
const defaultResolve = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === 'three') return { type: 'sourceFile', filePath: threeModule };
  return (defaultResolve ?? context.resolveRequest)(context, moduleName, platform);
};

module.exports = config;
