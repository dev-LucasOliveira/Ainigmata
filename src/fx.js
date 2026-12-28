// Imagem final: oclusão, neblina iluminada, facho da lanterna, borrão de movimento, brilho e correção de cor.
import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'

const vs = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}'
export function createFx(renderer, scene, camera, lights, low) {
  const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: low ? 0 : 4, depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType) })
  const n = lights.length, V3 = () => new THREE.Vector3(), prev = new THREE.Matrix4(), cur = new THREE.Matrix4()
  const air = new ShaderPass(new THREE.ShaderMaterial({
    uniforms: { tScene: { value: rt.texture }, tDepth: { value: rt.depthTexture }, invP: { value: new THREE.Matrix4() }, camW: { value: new THREE.Matrix4() }, prevVP: { value: prev }, camPos: { value: V3() }, res: { value: new THREE.Vector2() }, time: { value: 0 }, fogC: { value: new THREE.Color() }, fogD: { value: .02 }, blur: { value: 1 }, flash: { value: 0 },
      spotP: { value: V3() }, spotD: { value: V3() }, spotOn: { value: 1 }, pP: { value: lights.map(V3) }, pC: { value: lights.map(V3) } },
    vertexShader: vs,
    fragmentShader: `uniform sampler2D tScene,tDepth;uniform mat4 invP,camW,prevVP;uniform vec3 camPos,fogC,spotP,spotD,pP[${n}],pC[${n}];uniform vec2 res;uniform float time,fogD,blur,spotOn,flash;varying vec2 vUv;
      float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
      float hh(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
      float nn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z);}
      vec3 vpos(vec2 u){vec4 p=invP*vec4(u*2.-1.,texture2D(tDepth,u).r*2.-1.,1.);return p.xyz/p.w;}
      void main(){
        float raw=texture2D(tDepth,vUv).r,j=ign(gl_FragCoord.xy);vec3 P=vpos(vUv);vec3 W=(camW*vec4(P,1.)).xyz;
        vec4 q=prevVP*vec4(W,1.);vec2 vel=clamp((vUv-(q.xy/q.w*.5+.5))*blur,-.03,.03);
        vec3 c=vec3(0.);for(int i=0;i<${low ? 3 : 7};i++){c+=min(texture2D(tScene,vUv-vel*((float(i)+j)/${low ? '3.' : '7.'}-.5)).rgb,vec3(40.));}c/=${low ? '3.' : '7.'};
        ${low ? '' : `if(raw<.9999&&-P.z<30.){vec3 N=normalize(cross(dFdx(P),dFdy(P)));float o=0.,r=.55/-P.z;for(int i=0;i<10;i++){float a=(float(i)+j)*2.39996,l=sqrt((float(i)+.5)/10.);vec2 u=vUv+vec2(cos(a)*res.y/res.x,sin(a))*l*r;vec3 D=vpos(u)-P;float d=length(D);o+=max(dot(N,D)/(d+.001)-.12,0.)*smoothstep(1.1,.2,d);}c*=1.-clamp(o*.2,0.,.7);}`}
        vec3 d=W-camPos;float L=min(length(d),160.);d=normalize(d);
        float hy=camPos.y+d.y*min(L,40.)*.5,den=fogD*exp(-max(hy-3.,0.)*.09);float T=exp(-L*den*(raw>.9999?1.1:1.));
        c=mix(fogC*(1.+flash*5.),c,T);
        for(int i=0;i<${n};i++){vec3 k=camPos-pP[i];float b=dot(d,k),h=sqrt(max(dot(k,k)-b*b,.02));c+=pC[i]*(atan((L+b)/h)-atan(b/h))/h*fogD*.055;}
        if(spotOn>.01){float mx=min(L,17.),acc=0.;for(int i=0;i<12;i++){float t=(float(i)+j)/12.;t=t*t*mx;vec3 s=camPos+d*t,v=s-spotP;float l=length(v);float a=smoothstep(.87,.985,dot(v/l,spotD));acc+=a/(1.+l*l*.085)*(.45+1.1*nn(s*1.1+vec3(time*.5,-time*.15,time*.25)))*(2.*sqrt(t/mx)*mx/12.);}
          c+=vec3(1.,.93,.8)*acc*spotOn*fogD*.42;}
        gl_FragColor=vec4(c,1.);}` }))
  const grade = new ShaderPass(new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: null }, time: { value: 0 }, exposure: { value: 1.25 }, ring: { value: 0 }, dawn: { value: 0 }, cold: { value: 0 }, aspect: { value: 1 } }, vertexShader: vs,
    fragmentShader: `uniform sampler2D tDiffuse;uniform float time,exposure,ring,dawn,cold,aspect;varying vec2 vUv;
      vec3 aces(vec3 v){v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v;vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.432951)+.238081;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.);}
      float r(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      void main(){vec2 o=vUv-.5;float v=dot(o*vec2(mix(1.,aspect,.4),1.),o*vec2(mix(1.,aspect,.4),1.));vec2 k=o*(.0025+ring*.03)*v*4.+vec2(sin(time*9.+vUv.y*14.),0.)*ring*.004;
        vec3 c=vec3(texture2D(tDiffuse,vUv+k).r,texture2D(tDiffuse,vUv).g,texture2D(tDiffuse,vUv-k).b);
        if(ring>.01)c=mix(c,(texture2D(tDiffuse,vUv+vec2(.012,.004)*ring).rgb+texture2D(tDiffuse,vUv-vec2(.012,.004)*ring).rgb)*.5,.6*ring);
        c=aces(c*exposure);c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));
        float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,.96+dawn*.35-cold*.35-ring*.3);
        c+=mix(vec3(-.012,.008,.022),vec3(.03,.008,-.025),smoothstep(.05,.7,l))*(1.-dawn*.4);c=mix(c,c*c*(3.-2.*c),.18);
        c*=1.-v*(1.05+ring*1.4+cold*.8);c+=(r(vUv+fract(time))-.5)*(.032+ring*.04);
        gl_FragColor=vec4(c,1.);}` }))
  let show = scene, glow = lights; const wp = V3()
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType })), bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), .38, .55, 1.1)
  composer.addPass(air); composer.addPass(bloom); composer.addPass(grade)
  const a = air.uniforms, g = grade.uniforms; let first = true
  return {
    a, g,
    /** Troca o cenário filmado (cabine, quarto, palco). Sem argumentos, volta para a ilha. */
    use(s = scene, l = lights) { show = s; glow = l; first = true; s.add(camera) },
    cut() { first = true },
    size(w, h, ratio) { const W = Math.round(w * ratio), H = Math.round(h * ratio); rt.setSize(W, H); composer.setPixelRatio(ratio); composer.setSize(w, h); a.res.value.set(W, H); g.aspect.value = w / h },
    render(t, dt, spot, on) {
      camera.updateMatrixWorld(); renderer.setRenderTarget(rt); renderer.render(show, camera); renderer.setRenderTarget(null)
      a.invP.value.copy(camera.projectionMatrixInverse); a.camW.value.copy(camera.matrixWorld); a.camPos.value.setFromMatrixPosition(camera.matrixWorld); a.time.value = g.time.value = t
      cur.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); if (first) { prev.copy(cur); first = false }
      a.blur.value = Math.min(1, .011 / Math.max(dt, .004)); a.spotOn.value = on; a.spotP.value.copy(spot.position); a.spotD.value.copy(spot.target.position).sub(spot.position).normalize()
      for (let i = 0; i < n; i++) { const l = glow[i]; if (!l) { a.pC.value[i].setScalar(0); continue } a.pP.value[i].copy(l.getWorldPosition(wp)); a.pC.value[i].set(l.color.r, l.color.g, l.color.b).multiplyScalar(l.intensity) }
      composer.render(dt); prev.copy(cur)
    },
  }
}

/** Chuva em volta da câmera; brilha dentro do facho e não cai debaixo de teto. */
export function createRain(scene, low, roofs) {
  const N = low ? 2200 : 7000, geo = new THREE.InstancedBufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); geo.setIndex([0, 1, 2, 0, 2, 3]); geo.instanceCount = N
  geo.setAttribute('seed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: N * 4 }, Math.random), 4))
  const u = { time: { value: 0 }, amount: { value: 1 }, flash: { value: 0 }, spotP: { value: new THREE.Vector3() }, spotD: { value: new THREE.Vector3() }, on: { value: 1 }, roof: { value: roofs } }
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: u,
    vertexShader: `uniform float time,amount,flash,on;uniform vec3 spotP,spotD;uniform vec4 roof[${roofs.length}];attribute vec4 seed;varying float a;varying vec2 v;
      void main(){vec3 B=vec3(22.,14.,22.);vec3 p=seed.xyz*B;p.y-=time*(11.+seed.w*4.);p.x-=time*1.6;vec3 o=cameraPosition-B*.5;p=o+mod(p-o,B);
      float hide=step(amount,fract(seed.w*7.31));for(int i=0;i<${roofs.length};i++){vec4 r=roof[i];if(p.x>r.x&&p.x<r.y&&p.z>r.z&&p.z<r.w)hide=1.;}
      vec3 dir=normalize(vec3(-1.6,-12.,0.)),V=normalize(cameraPosition-p),s=normalize(cross(dir,V));float D=distance(cameraPosition,p);
      vec3 w=p-dir*position.y*(.32+seed.w*.25)+s*position.x*max(.0024,D*.0013);v=vec2(position.x,position.y);
      vec3 q=p-spotP;float l=length(q);a=(.018+flash*.35+on*smoothstep(.86,.97,dot(q/l,spotD))*.8/(1.+l*l*.06))*(1.-hide)*smoothstep(.4,1.6,D);
      gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader: 'varying float a;varying vec2 v;void main(){gl_FragColor=vec4(vec3(.75,.85,1.)*a*max(0.,1.-v.x*v.x)*max(0.,sin(v.y*3.14)),1.);}' }))
  m.frustumCulled = false; m.layers.set(1); m.renderOrder = 5; scene.add(m); return u
}
