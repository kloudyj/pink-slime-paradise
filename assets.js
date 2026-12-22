// Loads everything named in manifest.json. Missing files fall back to flat colours, never a crash.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
const BASE = '', FLAT = { concrete: 0x8c8068, steel: 0x909090, copper: 0xb96a3c, brass: 0xc89a48, belt: 0x5a5248, slime: 0xf07a9c, breading: 0xc9822e, overalls: 0x9a9284, paint: 0xd8578a, plaster: 0xcfc0a4, kraft: 0xc49a66, meat: 0xe98aa4, felt: 0xffffff };
export async function loadAssets(renderer, progress = () => {}) {
  const man = await (await fetch(BASE + 'manifest.json')).json(), avatars = await (await fetch(BASE + 'avatars.json?v=46')).json();
  const tl = new THREE.TextureLoader(), gl = new GLTFLoader(), jobs = [], mats = {}, models = {}; let done = 0;
  const track = p => { jobs.push(p.catch(e => console.warn('asset skipped', e?.message || e)).finally(() => progress(++done / jobs.length))) };
  const aniso = Math.min(16, renderer.capabilities.getMaxAnisotropy());
  for (const [name, d] of Object.entries(man.materials)) {
    const wet = name === 'slime' || name === 'meat';
    const m = mats[name] = new (wet ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial)({ color: FLAT[name] ?? 0x999999, roughness: .6 });
    if (wet) { m.clearcoat = name === 'meat' ? .45 : 1; m.clearcoatRoughness = .03; m.normalScale.setScalar(name === 'slime' ? .3 : .55); m.envMapIntensity = 1.5; m.emissive.set(0x4a0a1c); m.emissiveIntensity = .5 }
    if (['brass', 'copper', 'steel'].includes(name)) m.normalScale.setScalar(.35);
    const tex = (file, slots, srgb) => file && track(tl.loadAsync(BASE + file).then(t => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.setScalar(d.repeat || 1); t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      for (const s of slots) m[s] = t;
      if (slots.includes('map')) m.color.set(d.tint || 0xffffff);
      if (slots.includes('roughnessMap')) m.roughness = 1; if (slots.includes('metalnessMap')) m.metalness = 1; m.needsUpdate = true;
    }));
    tex(d.color, ['map'], true); tex(d.normal, ['normalMap']); tex(d.orm, ['aoMap', 'roughnessMap', 'metalnessMap']);
    tex(d.ao, ['aoMap']); tex(d.roughness, ['roughnessMap']); tex(d.metalness, ['metalnessMap']);
  }
  const model = (key, d) => track(gl.loadAsync(BASE + d.file).then(g => {
    const s = g.scene; s.scale.setScalar(d.scale || 1); s.position.y = d.y || 0; s.rotation.y = d.rotateY || 0;
    s.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true }); const w = new THREE.Group(); w.add(s);
    if (d.height) { w.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(w), k = d.height / Math.max(.001, b.max.y - b.min.y); s.scale.multiplyScalar(k); s.position.set(-(b.min.x + b.max.x) / 2 * k, -b.min.y * k + (d.y || 0), -(b.min.z + b.max.z) / 2 * k) } // any size of export: fit it, feet on the floor
    models[key] = w; w.userData.clips = g.animations;
  }));
  for (const [k, d] of Object.entries(man.models)) if (d?.file) model(k, d);
  for (const a of avatars) if (a.model?.file) model('avatar:' + a.id, a.model);
  let env = null;
  if (man.environment) track((/\.hdr$/i.test(man.environment) ? new RGBELoader() : tl).loadAsync(BASE + man.environment).then(t => { t.mapping = THREE.EquirectangularReflectionMapping; if (!/\.hdr$/i.test(man.environment)) t.colorSpace = THREE.SRGBColorSpace; env = t }));
  await Promise.all(jobs);
  return { mats, models, avatars, env };
}
