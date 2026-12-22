// Makes the straight line wind, climb and twist. Everything is built and simulated on a straight
// belt; this patches every material so the GPU bends the world around the gnome. Import first.
import * as THREE from 'three';
export const bend = { uS: { value: 0 }, uK: { value: 0 } };
const C = THREE.ShaderChunk, fn = `
uniform float uS; uniform float uK;
float pX(float s){return 9.*sin(.03*s)+2.6*sin(.067*s+1.3);} float dX(float s){return .27*cos(.03*s)+.1742*cos(.067*s+1.3);}
float pY(float s){return 2.7*sin(.041*s)+.8*sin(.083*s+.7);} float dY(float s){return .1107*cos(.041*s)+.0664*cos(.083*s+.7);}
float pR(float s){return .22*sin(.03*s+.9)+.13*sin(.061*s);}
vec4 bendW(vec4 p){ if(uK<=0.) return p; float d=clamp(-p.z,-24.,100.),s=uS+d; float r=(pR(s)-pR(uS))*uK,c=cos(r),n=sin(r);
 p.xy=mat2(c,n,-n,c)*p.xy; p.x+=uK*(pX(s)-pX(uS)-.8*dX(uS)*d); p.y+=uK*(pY(s)-pY(uS)-.55*dY(uS)*d); return p; }
`;
const swap = (s, a, b) => { if (!s.includes(a)) throw Error('bend patch: ' + a); return s.replace(a, b) };
C.project_vertex = swap(C.project_vertex, 'mvPosition = modelViewMatrix * mvPosition;', 'mvPosition = viewMatrix * bendW( modelMatrix * mvPosition );');
C.worldpos_vertex = swap(C.worldpos_vertex, 'worldPosition = modelMatrix * worldPosition;', 'worldPosition = bendW( modelMatrix * worldPosition );');
THREE.Material.prototype.onBeforeCompile = function (sh) {
  if (!/#include <(project_vertex|common)>/.test(sh.vertexShader)) return;
  sh.uniforms.uS = bend.uS; sh.uniforms.uK = bend.uK; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + fn);
  sh.vertexShader = sh.vertexShader.replace(/vec4 mvPosition = modelViewMatrix\s*\[\s*3\s*\];|vec4 mvPosition = modelViewMatrix \* vec4\( 0\.0, 0\.0, 0\.0, 1\.0 \);/, 'vec4 mvPosition = viewMatrix * bendW( modelMatrix * vec4( 0.0, 0.0, 0.0, 1.0 ) );');
};
const curv = s => -9 * .0009 * Math.sin(.03 * s) - 2.6 * .00449 * Math.sin(.067 * s + 1.3);
export const lean = s => curv(s) * bend.uK.value;      // how hard the track is turning here
export const slope = s => (.1107 * Math.cos(.041 * s) + .0664 * Math.cos(.083 * s + .7)) * bend.uK.value;
