// Rooms whose light was worked out in Blender. A room is a model plus a sheet of baked light that all of its
// surfaces share; the page only adds reflections and the boy's shadow.
import * as THREE from 'three';

// This matches blender/kit.py.
const LIGHT_RANGE = 2.5;
// What baked light falls to where the boy blocks the sun.
const SHADE = 0.5;

/** Swaps a material's own lighting for the baked sheet. */
function useBakedLight(material, sheet) {
  material.lightMap = sheet;
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <shadowmap_pars_fragment>', `#include <shadowmap_pars_fragment>
        #include <shadowmask_pars_fragment>`)
      .replace('#include <lights_fragment_maps>', `
        vec3 stored = texture2D(lightMap, vLightMapUv).rgb;
        vec3 baked = stored * stored * ${LIGHT_RANGE.toFixed(1)};
        baked = mix(min(baked, vec3(${SHADE.toFixed(2)})), baked, getShadowMask());
        irradiance = baked * PI;
        radiance += getIBLRadiance(geometryViewDir, geometryNormal, material.roughness)
          * clamp(dot(baked, vec3(0.333)), 0.0, 1.0);`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        reflectedLight.directDiffuse = vec3(0.0);
        reflectedLight.directSpecular = vec3(0.0);`);
  };
  material.customProgramCacheKey = () => 'baked-light';
}

/** Leaves and grass are pictures with see-through edges: cut them out, so they need no sorting. */
function cutOut(material) {
  Object.assign(material, { transparent: false, alphaTest: 0.45, depthWrite: true, side: THREE.DoubleSide });
}

/** Loads `models/<name>.glb` and its light. */
export async function loadRoom(loader, name) {
  const [gltf, sheet] = await Promise.all([
    loader.loadAsync(`./models/${name}.glb`),
    new THREE.TextureLoader().loadAsync(`./models/${name}-light.webp`),
  ]);
  sheet.flipY = false;
  sheet.channel = 1;
  gltf.scene.traverse((part) => {
    if (!part.isMesh) return;
    if (part.geometry.attributes.uv1) {
      part.receiveShadow = true;
      useBakedLight(part.material, sheet);
    }
    if (part.material.name.startsWith('leaves')) cutOut(part.material);
    if (part.material.map) part.material.map.anisotropy = 8;
  });
  return gltf.scene;
}
