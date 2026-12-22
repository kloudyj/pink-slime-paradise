import * as THREE from 'three';

// Project ink in rest coordinates, so it follows the skin through every pose.
let ink;
function tattoo() {
  if (ink) return ink;
  const sheet = document.createElement('canvas');
  sheet.width = sheet.height = 512;
  const c = sheet.getContext('2d');
  c.lineJoin = c.lineCap = 'round';
  c.strokeStyle = '#272534';
  const line = (s, w=5, fill=0) => {
    const p = new Path2D(s);
    if (fill) { c.fillStyle = 'rgba(32,27,38,'+fill+')'; c.fill(p) }
    c.lineWidth = w; c.stroke(p);
  };
  for (const flip of [false,true]) {
    c.save();
    if (flip) { c.translate(512,0); c.scale(-1,1); c.translate(0,10) }
    line('M205 117 C196 60 137 38 91 78 C66 101 67 136 90 150 Q64 110 119 106 Q130 85 155 106 C206 145 72 159 83 256 Q91 309 151 320 C198 325 190 377 173 399 Q221 362 207 323 C182 272 114 275 132 230 C153 175 228 180 205 117Z',7,.46);
    line('M89 137 Q88 103 116 84 Q149 65 185 114 Q204 144 168 164 Q113 196 110 226 Q91 274 160 300 Q204 318 193 369 M83 120 Q58 104 56 143 Q77 133 93 160 M102 133 Q132 154 153 128 Q121 148 117 112',4);
    line('M100 189 Q25 213 58 282 Q67 253 94 256 M154 191 Q196 179 191 249 Q174 220 135 239 M177 306 Q216 279 226 252 Q237 317 201 331',6,.38);
    for (let j=0;j<6;j++) line('M'+(58+j*4)+' 254 Q'+(42+j*7)+' 231 96 199',2);
    for (let j=0;j<8;j++) {
      c.save(); c.translate(144-35*Math.sin(j*.53),172+j*17); c.rotate(.55-j*.18);
      line('M-18 0 Q-10 19 0 0 Q10 19 20 0',3); c.restore();
    }
    line('M118 66 C134 5 214 42 179 69 C156 82 141 51 163 53 M196 97 C251 66 243 162 209 155 Q181 146 204 132 M86 82 Q24 50 34 128 Q38 87 75 109',5);
    line('M98 94 Q110 75 128 90 Q112 108 98 94Z',5,.7);
    if(!flip)line('M175 389 Q181 433 125 470 Q181 469 198 439 L239 487 Q245 444 194 373 M165 453 L188 423 L215 453',6,.51);
    else line('M176 383 Q100 361 74 402 Q101 388 130 413 Q97 413 107 436 Q149 409 195 418 L220 388 L195 399Z',5,.55);
    c.restore();
  }
  line('M256 160 Q243 109 209 94 L228 87 L208 56 L240 67 L256 15 L274 65 L309 54 L288 87 L306 94 Q274 113 256 160Z M256 57 L256 130 M237 77 L256 107 L276 77',5,.36);
  ink = new THREE.CanvasTexture(sheet);
  return ink;
}

export function customize45(root, body) {
  root.traverse(o=>{
    if (!o.isSkinnedMesh) return;
    const m = o.material = o.material.clone();
    const base = m.onBeforeCompile;
    m.customProgramCacheKey = ()=>'45-ink-v1';
    m.onBeforeCompile = function(sh,r) {
      base.call(this,sh,r);
      sh.uniforms.backInk={value:tattoo()};
      sh.vertexShader='varying vec3 rest45;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nrest45=position;');
      sh.fragmentShader='uniform sampler2D backInk; varying vec3 rest45;\n'+sh.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        vec2 inkUV = vec2(rest45.z/.295+.5,(rest45.y-.244)/.292);
        float a45 = texture2D(backInk,inkUV).a * (1.-smoothstep(-.045,-.015,rest45.x));
        diffuseColor.rgb *= mix(vec3(1.), vec3(.15,.19,.26), a45*.83);
      `);
    };
  });
  // Raised polished numeral faces, dark bevels, and a bail over the old charm.
  const chain=new THREE.Group();body.add(chain);
  chain.position.set(.008,1.13,-.605);chain.rotation.order='YXZ';chain.rotation.y=Math.PI;chain.rotation.x=-.59;
  const silver=new THREE.MeshStandardMaterial({color:0xfafafa,metalness:.32,roughness:.26,emissive:0xb8bbc3});
  const edge=new THREE.MeshStandardMaterial({color:0x524a48,metalness:.8,roughness:.31});
  const verts=a=>a.map(([x,y])=>new THREE.Vector2((x-50)*.0036,(38-y)*.0036));
  const four=new THREE.Shape(verts([[25,3],[42,3],[42,43],[48,43],[48,56],[42,56],[42,72],[27,72],[27,56],[0,56],[0,42]]));
  four.holes.push(new THREE.Path(verts([[27,21],[13,43],[27,43]])));
  const five=new THREE.Shape(verts([[55,3],[98,3],[98,17],[69,17],[68,29],[79,26],[91,29],[99,39],[100,56],[93,68],[80,73],[65,72],[52,64],[51,55],[66,53],[71,60],[80,60],[85,55],[85,44],[79,39],[71,40],[66,45],[52,44]]));
  const charm=new THREE.Mesh(new THREE.ExtrudeGeometry([four,five],{depth:.02,bevelThickness:.005,bevelSize:.003,bevelSegments:2}),[silver,edge]);
  chain.add(charm);
  const bail=new THREE.Mesh(new THREE.TorusGeometry(.032,.01,8,18),silver);
  bail.position.set(0,.152,.005);chain.add(bail);
}
