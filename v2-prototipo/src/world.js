import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

let seed = 417;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const range = (a, b) => a + rnd() * (b - a);

export const pathX = z => Math.sin(z * .07) * 5;
// Altura do terreno: o mar fica em y=0, a mata em z negativo.
export function height(x, z) {
  let h = 1.15 - z * .055 + Math.sin(x * .13 + z * .05) * .22 + Math.sin(x * .37) * Math.sin(z * .31) * .1;
  if (z < -14) h += Math.min(5, (-14 - z) * .05);
  const side = Math.max(0, Math.abs(x) - 36); h -= side * side * .02;
  return Math.max(h, -4);
}

// Pé descalço: calcanhar, planta e cinco dedos
function footGeometry() {
  const oval = (x, y, rx, ry) => new THREE.Shape().absellipse(x, y, rx, ry, 0, Math.PI * 2);
  const toes = [0, 1, 2, 3, 4].map(i => oval(-.04 + i * .021, .15 - i * i * .0025, .013 - i * .0012, .016 - i * .0015));
  return new THREE.ShapeGeometry([oval(0, -.09, .036, .05), oval(.008, -.01, .026, .07), oval(0, .07, .052, .055), ...toes], 8).rotateX(-Math.PI / 2);
}

const DAY = { top: '#39617c', low: '#ef9f68', sun: '#ffd0a0', sunI: 3.4, amb: 1.5 };
const NIGHT = { top: '#060b16', low: '#1c2c3c', sun: '#7d9cc4', sunI: .5, amb: .35 };

export async function buildWorld(scene) {
  const gltf = await new GLTFLoader().loadAsync(import.meta.env.BASE_URL + 'models/beach.glb');
  const models = Object.fromEntries(gltf.scene.children.map(o => [o.name, o]));
  const solids = [], things = {};

  // Céu, luz e neblina
  const low = new THREE.Color(DAY.low), sunDir = new THREE.Vector3(-.62, .34, .72).normalize();
  scene.fog = new THREE.FogExp2(low.clone(), .0125);
  const skyU = { top: { value: new THREE.Color(DAY.top) }, low: { value: low }, sun: { value: sunDir }, night: { value: 0 } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: skyU,
    vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 d; uniform vec3 top,low,sun; uniform float night;
      void main(){ vec3 n=normalize(d); vec3 c=mix(low,top,pow(clamp(n.y,0.,1.),.55));
        float s=max(dot(n,sun),0.); c+=(vec3(1.,.55,.25)*pow(s,9.)*.4+vec3(1.,.72,.38)*smoothstep(.9991,.9994,s)*2.5)*(1.-night);
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  scene.add(sky);
  const hemi = new THREE.HemisphereLight('#bcd2dc', '#a58a68', DAY.amb);
  const sun = new THREE.DirectionalLight(DAY.sun, DAY.sunI);
  sun.position.copy(sunDir).multiplyScalar(70); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .16;
  Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 150 });
  scene.add(hemi, sun);

  // Terreno, com areia molhada, areia seca e chão de mata
  const g = new THREE.PlaneGeometry(150, 130, 150, 130).rotateX(-Math.PI / 2).translate(0, 0, -20);
  const p = g.attributes.position, col = new Float32Array(p.count * 3);
  const wet = new THREE.Color('#9a7d5d'), dry = new THREE.Color('#dcc094'), soil = new THREE.Color('#4d4a2f'), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), h = height(x, z); p.setY(i, h);
    c.copy(wet).lerp(dry, THREE.MathUtils.smoothstep(h, .1, .75));
    const onPath = THREE.MathUtils.smoothstep(Math.abs(x - pathX(z)), 1.3, 3.2);
    c.lerp(soil, THREE.MathUtils.smoothstep(-z + Math.sin(x * .4) * 2, 11, 19) * (.25 + .75 * onPath));
    c.multiplyScalar(range(.95, 1.05)); c.toArray(col, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
  const ground = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  ground.receiveShadow = true; scene.add(ground);

  // Mar: a profundidade em cada vértice define a cor e a espuma
  const sg = new THREE.PlaneGeometry(500, 500, 250, 250).rotateX(-Math.PI / 2).translate(0, 0, 120);
  const depth = new Float32Array(sg.attributes.position.count);
  for (let i = 0; i < depth.length; i++) depth[i] = -height(sg.attributes.position.getX(i), sg.attributes.position.getZ(i));
  sg.setAttribute('depth', new THREE.BufferAttribute(depth, 1));
  const seaU = { t: { value: 0 }, low: skyU.low, sun: skyU.sun, night: skyU.night };
  const sea = new THREE.Mesh(sg, new THREE.ShaderMaterial({
    transparent: true, uniforms: seaU,
    vertexShader: `attribute float depth; uniform float t; varying float dp; varying vec3 w;
      void main(){ vec3 q=position; q.y+=sin(q.z*.35+t*.9)*.07+sin(q.x*.21-t*.6)*.05; dp=depth+q.y; w=q; gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.); }`,
    fragmentShader: `uniform float t,night; uniform vec3 low,sun; varying float dp; varying vec3 w;
      void main(){
        vec2 a=w.xz; vec3 n=normalize(vec3(cos(a.x*1.3+t*1.1)*.05+cos(a.x*.5-a.y*.8+t)*.06,1.,cos(a.y*1.7-t*1.4)*.06+cos(a.y*.6+a.x*.4+t*.8)*.06));
        vec3 v=normalize(cameraPosition-w); float fr=pow(1.-max(dot(n,v),0.),3.);
        vec3 c=mix(vec3(.09,.40,.40),vec3(.01,.12,.19),smoothstep(0.,3.,dp))*(1.-.85*night);
        c=mix(c,low,fr*.42);
        c+=vec3(1.,.7,.4)*pow(max(dot(reflect(-v,n),sun),0.),90.)*1.3*(1.-night);
        float edge=dp+sin(a.x*.9+t*.7)*.05+sin(a.x*2.3-t)*.025;
        float foam=smoothstep(.2,.05,edge)+smoothstep(.07,.0,abs(edge-.42-sin(t*.5)*.12))*.45;
        c=mix(c,vec3(.92,.9,.84)*(1.-.8*night),clamp(foam,0.,.9));
        float f=1.-exp(-pow(length(cameraPosition-w)*.0055,2.)); c=mix(c,low,f);
        gl_FragColor=vec4(c,max(smoothstep(-.02,.9,dp)*.95+.04,clamp(foam,0.,.8)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  scene.add(sea);

  // Objetos repetidos viram instâncias: muitos na tela, poucas chamadas de desenho
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  function scatter(name, spots) {
    models[name].updateMatrixWorld(true);
    models[name].traverse(o => {
      if (!o.isMesh) return;
      const im = new THREE.InstancedMesh(o.geometry, o.material, spots.length);
      spots.forEach(([x, z, s, r], i) => im.setMatrixAt(i, m4.compose(new THREE.Vector3(x, height(x, z) - .08, z), q.setFromAxisAngle(up, r), new THREE.Vector3(s, s, s))));
      im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); scene.add(im);
    });
  }
  const spots = { palm_a: [], palm_b: [], palm_c: [], tree_a: [], tree_b: [], fern: [], rock_a: [], rock_b: [] };
  const put = (n, x, z, s, solid) => { spots[n].push([x, z, s, rnd() * 6.28]); if (solid) solids.push([x, z, solid * s]); };
  const free = (x, z, gap) => Math.abs(x - pathX(z)) > gap && height(x, z) > .5;
  for (const [n, x, z] of [['palm_a', -11, -6], ['palm_b', -18, -3], ['palm_c', -14, 0], ['palm_a', 12, -8], ['palm_b', 17, -4], ['palm_c', 24, -2], ['palm_a', 27, -7], ['palm_b', -27, -5], ['palm_a', -5.5, -10], ['palm_b', 6, -11]]) put(n, x, z, range(.9, 1.15), .35);
  for (let i = 0; i < 260; i++) {
    const x = range(-42, 42), z = range(-78, -14);
    if (free(x, z, 3) && !solids.some(s => Math.hypot(s[0] - x, s[1] - z) < 2.3)) put(rnd() < .72 ? (rnd() < .5 ? 'tree_a' : 'tree_b') : 'palm_b', x, z, range(.8, 1.25), .4);
  }
  for (let i = 0; i < 480; i++) { const x = range(-40, 40), z = range(-75, -11); if (free(x, z, 1.7)) put('fern', x, z, range(.6, 1.5)); }
  for (let i = 0; i < 34; i++) { const s = i % 2 ? -1 : 1, x = s * range(29, 41), z = range(-10, 22); put(i % 3 ? 'rock_a' : 'rock_b', x, z, range(.7, 2.3), 1); }
  for (const n in spots) scatter(n, spots[n]);

  // Objetos únicos da história
  function place(id, model, x, z, ry = 0, solid = 0, dy = 0) {
    const o = models[model].clone(); o.position.set(x, height(x, z) + dy, z); o.rotation.y = ry;
    o.traverse(m => { m.castShadow = m.receiveShadow = true; });
    scene.add(o); things[id] = o; if (solid) solids.push([x, z, solid]); return o;
  }
  place('person_a', 'person_a', -4.6, 2.3, 1.3, .5); place('person_b', 'person_b', -1.2, .6, .3, .4);
  place('person_c', 'person_c', 1.3, 2.6, -1.4, .5); place('person_d', 'person_d', 9.5, 6.2, -.5, .4);
  place('fire', 'firepit', -1.6, 3.4, 0, .8); place('suitcase', 'suitcase', 11.4, 8.6, -.35, .5);
  place('chute', 'parachute', -9, 9.5, .7, 0); place('tail', 'plane_tail', -21, 13.5, .45, 0, -.35);
  for (const [dx, r] of [[-2.6, 1.6], [-1, 1.4], [.8, 1.1], [2.4, .7]]) solids.push([-21 + dx * Math.cos(.45), 13.5 - dx * Math.sin(.45), r]);
  [[-13.5, 4.5], [5.5, -4.5], [19, 3.5], [-25, 3]].forEach(([x, z], i) => place('wood' + i, 'driftwood', x, z, i * 1.9));

  // Pegadas: saem do mar e entram na mata
  const foot = new THREE.InstancedMesh(footGeometry(), new THREE.MeshBasicMaterial({ color: '#3b2917', transparent: true, opacity: .55, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 }), 110);
  for (let i = 0; i < 110; i++) {
    const z = 17 - i * .68, x = pathX(z) + (i % 2 ? .15 : -.15), e = .15;
    const n = new THREE.Vector3(height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)).normalize();
    foot.setMatrixAt(i, m4.compose(new THREE.Vector3(x, height(x, z) + .025, z), q.setFromUnitVectors(up, n), new THREE.Vector3(i % 2 ? 1.15 : -1.15, 1, 1.15)));
  }
  scene.add(foot); foot.frustumCulled = false;

  // Fogo
  const fire = new THREE.Group(); fire.position.copy(things.fire.position); fire.visible = false;
  const logs = models.campfire_logs.clone(); fire.add(logs);
  const flames = [['#ff5a1f', .24, .7, .1, 0], ['#ff5a1f', .2, .58, -.12, .08], ['#ff7a24', .2, .5, .02, -.13], ['#ffa02e', .15, .48, 0, .02], ['#ffe08a', .09, .3, 0, 0]].map(([color, r, h, x, z]) => {
    const f = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7, 3).translate(0, h / 2, 0), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .6, blending: THREE.AdditiveBlending, depthWrite: false }));
    f.position.set(x, .15, z); fire.add(f); return f;
  });
  const glow = new THREE.PointLight('#ff8a3c', 0, 22, 1.6); glow.position.y = 1.1; fire.add(glow); scene.add(fire);

  const A = new THREE.Color(), B = new THREE.Color();
  const mix = (key, k, out) => out.copy(A.set(DAY[key])).lerp(B.set(NIGHT[key]), k);
  return {
    things, solids,
    lightFire() { fire.visible = true; },
    reset() { fire.visible = false; Object.values(things).forEach(o => { o.visible = true; }); },
    update(t, night, eye) {
      sky.position.copy(eye); seaU.t.value = t; skyU.night.value = night;
      mix('top', night, skyU.top.value); mix('low', night, low); scene.fog.color.copy(low); mix('sun', night, sun.color);
      sun.intensity = THREE.MathUtils.lerp(DAY.sunI, NIGHT.sunI, night); hemi.intensity = THREE.MathUtils.lerp(DAY.amb, NIGHT.amb, night);
      if (fire.visible) {
        flames.forEach((f, i) => { f.scale.set(1 + Math.sin(t * 9 + i) * .12, 1 + Math.sin(t * 13 + i * 2) * .2, 1); f.rotation.y = t * (1 + i); });
        glow.intensity = 26 + Math.sin(t * 17) * 4 + Math.sin(t * 7.3) * 4;
      }
    },
  };
}
