// Expo's default Metro config, plus 3D model formats so `require('./x.glb')`
// bundles the file as an asset (used by src/world/assets/manifest.ts).
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
config.resolver.assetExts.push('glb', 'gltf', 'bin');

module.exports = config;
