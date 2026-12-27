import * as THREE from 'three';
import { createDrones } from './drones.js';
import { createCrowd } from './crowd.js';

const C = h => new THREE.Color(h);
const lerp = THREE.MathUtils.lerp;
const TAU = Math.PI * 2;

// One keyframe per [data-scene] section. The camera moves on a cylinder round the stage.
//  a: angle (deg), r: radius, h: height, ly/lz: look-at, rise: mic lift, beams: stage lights, sx: sideways shift
//  form: what the drones draw, at screen position nx/ny (-1..1), fw: its share of the screen width
const KEYS = [
  { a: 0,   r: 21, h: 2.5,  ly: 6.4,  lz: 0, rise: .56, night: 0,   bulbs: .3, phones: 0,  phase: .31, sx: .23, beams: 0,   form: 'ring' },
  { a: -16, r: 26, h: 3,    ly: 9.4,  lz: 0, rise: .5,  night: .42, bulbs: .8, phones: 0,  phase: .36, sx: .2,  beams: .45, form: 'text:வணக்கம்', nx: .4, ny: .5, fw: .5 },
  { a: 18,  r: 24, h: 4.2,  ly: 8.6,  lz: 0, rise: .62, night: .72, bulbs: 1,  phones: .3, phase: .43, sx: .2,  beams: 1,   form: 'bars', nx: .4, ny: .46, fw: .54 },
  { a: 192, r: 21, h: 9,    ly: 7.8,  lz: 6, rise: .8,  night: .88, bulbs: 1,  phones: 1,  phase: .5,  sx: .2,  beams: 1,   form: 'text:ONCE MORE!', nx: .38, ny: .56, fw: .54 },
  { a: 300, r: 38, h: 13,   ly: 10.5, lz: 0, rise: 1,   night: 1,   bulbs: 1,  phones: .4, phase: .5,  sx: .2,  beams: .7,  form: 'text:நன்றி', nx: .4, ny: .5, fw: .44 },
  { a: 360, r: 34, h: 5,    ly: 17,   lz: 0, rise: 1,   night: 1,   bulbs: .8, phones: 0,  phase: .5,  sx: 0,   beams: .3,  form: 'scatter' },
  { a: 364, r: 30, h: 5,    ly: 11,   lz: 0, rise: .8,  night: 1,   bulbs: .8, phones: 0,  phase: .5,  sx: .1,  beams: .5,  form: 'scatter' },
  { a: 368, r: 23, h: 4.4,  ly: 8.8,  lz: 0, rise: .6,  night: 1,   bulbs: 1,  phones: 1,  phase: .5,  sx: .23, beams: 1,   form: 'name', nx: .46, ny: .52, fw: .46 }
];

// Tiling cloud noise, worked out once instead of per pixel per frame.
function noiseTexture(S = 256) {
  const data = new Uint8Array(S * S * 4), sum = new Float32Array(S * S);
  for (let o = 0, cells = 8, amp = .5; o < 5; o++, cells *= 2, amp *= .5) {
    const g = Float32Array.from({ length: cells * cells }, Math.random), f = t => t * t * (3 - 2 * t);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const u = x / S * cells, v = y / S * cells, i = u | 0, j = v | 0, a = f(u - i), b = f(v - j), i1 = (i + 1) % cells, j1 = (j + 1) % cells;
      sum[y * S + x] += amp * lerp(lerp(g[j * cells + i], g[j * cells + i1], a), lerp(g[j1 * cells + i], g[j1 * cells + i1], a), b);
    }
  }
  sum.forEach((v, i) => data.fill(v * 255, i * 4, i * 4 + 4));
  const t = new THREE.DataTexture(data, S, S);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}

export function createScene(canvas, { still }) {
  const small = matchMedia('(max-width: 820px)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  let covered = false, ratio = Math.min(devicePixelRatio, small ? 1.5 : 1.25), slow = 0;
  renderer.setPixelRatio(ratio);
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x2a474c, 24, 95);
  const camera = new THREE.PerspectiveCamera(40, 1, .1, 400);
  const noise = { value: noiseTexture() };
  const U = { time: { value: 0 }, night: { value: 0 }, energy: { value: 0 } };

  // Drawn after the solid things so hidden sky costs nothing.
  // Sky: teal and ember dusk, taken from Ranjith's own sunset reel, falling to night.
  const sky = new THREE.Mesh(new THREE.SphereGeometry(200, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { ...U, noise, d0: { value: C('#ef6a3c') }, d1: { value: C('#5d8785') }, d2: { value: C('#1c3a43') }, n0: { value: C('#1d4048') }, n1: { value: C('#0c222a') }, n2: { value: C('#050f14') } },
    vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform float time,night;uniform vec3 d0,d1,d2,n0,n1,n2;uniform sampler2D noise;float hash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
      void main(){vec3 v=normalize(d);float y=max(v.y,0.);
      float g=smoothstep(0.,.17,y),k=smoothstep(.12,.7,y);
      vec3 c=mix(mix(mix(d0,d1,g),d2,k),mix(mix(n0,n1,g),n2,k),night);
      vec2 q=v.xz/(y+.22)*vec2(.12,.33);float cl=smoothstep(.46,.72,.6*texture2D(noise,q+time*.0012).r+.4*texture2D(noise,q*1.7-time*.0009).r);
      c=mix(c,mix(mix(d0,d2*1.15,smoothstep(.02,.3,y)),n1*1.35,night),cl*.62*smoothstep(0.,.08,y));
      vec3 s=v*150.;float h=hash(floor(s));float st=step(.9972,h)*smoothstep(.5,.1,length(fract(s)-.5));
      c+=st*night*smoothstep(.08,.3,y)*(1.-cl)*(.55+.45*sin(time*1.6+h*900.));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
      }`
  }));
  sky.renderOrder = 1; scene.add(sky);

  // Hills
  [[92, 11, 3, '#23424a', '#0b1d24'], [70, 6, 9, '#142b32', '#07151a']].forEach(([r, amp, seed, day, dark]) => {
    const n = 220, pos = [], idx = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n * TAU;
      const h = 1.5 + amp * Math.pow(.5 + .5 * Math.sin(t * 5 + seed), 1.6) * (.6 + .4 * Math.sin(t * 13 + seed * 2)) + Math.sin(t * 47 + seed) * .35;
      pos.push(Math.sin(t) * r, -3, Math.cos(t) * r, Math.sin(t) * r, h, Math.cos(t) * r);
      if (i < n) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    const m = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, fog: false });
    m.userData = { day: C(day), dark: C(dark) };
    const mesh = new THREE.Mesh(g, m);
    mesh.onBeforeRender = () => m.color.lerpColors(m.userData.day, m.userData.dark, U.night.value);
    scene.add(mesh);
  });

  const hemi = new THREE.HemisphereLight(0x8fb9b8, 0xb4532f, 1.5);
  const sunset = new THREE.DirectionalLight(0xf0733f, 1.6); sunset.position.set(-20, 7, -26);
  const moonLight = new THREE.PointLight(0xffe2a0, 0, 60, 1.4);
  const warm = new THREE.PointLight(0xffa648, 0, 45, 1.5); warm.position.set(0, 7.5, 14);
  scene.add(hemi, sunset, moonLight, warm);

  // Ground and kolam
  const ground = new THREE.Mesh(new THREE.CircleGeometry(100, 64), new THREE.MeshStandardMaterial({ color: '#3a3f3a', roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; scene.add(ground);
  const kolamMat = new THREE.MeshBasicMaterial({ map: kolam(), transparent: true, depthWrite: false, color: '#fff1d2' });
  const kolamMesh = new THREE.Mesh(new THREE.PlaneGeometry(15.4, 15.4), kolamMat);
  kolamMesh.rotation.x = -Math.PI / 2; kolamMesh.position.y = .02; scene.add(kolamMesh);

  // Stage
  const std = (color, roughness = .7, metalness = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
  const wood = std('#5b2e22', .55), brass = std('#c98f2e', .32, .85, { emissive: '#3a2406' });
  [[4.9, .35, .175], [4.2, .4, .55]].forEach(([r, h, y]) => {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 72), wood); s.position.y = y; scene.add(s);
    const e = new THREE.Mesh(new THREE.TorusGeometry(r, .045, 8, 96), std('#f5c33b', .4, .3, { emissive: '#b97a14', emissiveIntensity: .8 }));
    e.rotation.x = Math.PI / 2; e.position.y = y + h / 2; scene.add(e);
  });

  // Brass lamps
  const lampGeo = new THREE.LatheGeometry([[0, 0], [.42, 0], [.4, .1], [.12, .22], [.07, .7], [.13, .82], [.06, .95], [.06, 1.5], [.38, 1.62], [.4, 1.7], [.08, 1.72], [.05, 2.05], [0, 2.2]].map(p => new THREE.Vector2(...p)), 28);
  const flames = [];
  [-1, 1].forEach(s => {
    const l = new THREE.Mesh(lampGeo, brass); l.position.set(s * 3.5, .75, 1.5); scene.add(l);
    for (let i = 0; i < 5; i++) { const t = i / 5 * TAU; flames.push([s * 3.5 + Math.cos(t) * .37, 2.55, 1.5 + Math.sin(t) * .37]); }
  });

  // The moon that is a microphone
  const mic = new THREE.Group(); scene.add(mic);
  const moonU = { ...U, noise, sun: { value: new THREE.Vector3(1, 0, 0) }, lit: { value: C('#ffe9b8') }, mare: { value: C('#b98d58') }, shade: { value: C('#0d2027') }, wire: { value: C('#f0863a') } };
  const moon = new THREE.Mesh(new THREE.SphereGeometry(3, 96, 64), new THREE.ShaderMaterial({
    uniforms: moonU,
    vertexShader: 'varying vec3 o,n,e;void main(){o=normalize(position);n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);e=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',
    fragmentShader: `varying vec3 o,n,e;uniform vec3 sun,lit,mare,shade,wire;uniform float time,energy;uniform sampler2D noise;
      float line(float x,float w){float f=abs(fract(x)-.5);return smoothstep(.14+w,.14-w,f)*smoothstep(1.,.35,w);}
      void main(){vec3 N=normalize(n),E=normalize(e);
      float lon=atan(o.x,o.z)/6.2831853,lat=asin(clamp(o.y,-1.,1.))/3.14159265;
      vec2 g=vec2(lon*46.,lat*25.);float dl=min(fwidth(lon),fwidth(fract(lon+1.)))*46.+fwidth(lat)*25.;float a=line(g.x+g.y,dl),b=line(g.x-g.y,dl);
      float w=max(a,b)*smoothstep(.985,.9,abs(o.y));
      float day=smoothstep(-.1,.22,dot(N,sun));
      float m=smoothstep(.42,.62,texture2D(noise,vec2(lon,lat*.5)).r);float cr=texture2D(noise,vec2(lon*4.,lat*2.)).r;
      vec3 rock=mix(lit,mare,m*.8)*(.72+.5*cr);
      float rim=pow(1.-max(dot(N,E),0.),2.6);
      vec3 c=mix(shade*(.55+w*.3),rock*mix(.42,1.12,w),day);
      c+=wire*w*(1.-day)*(.2+.9*energy+rim*.8);
      c+=wire*rim*(.12+.5*energy);
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
      }`
  }));
  mic.add(moon);
  const steel = std('#243c44', .34, .75, { emissive: '#0a171b' });
  const body = new THREE.Mesh(new THREE.LatheGeometry([[2.55, -1.75], [2.68, -1.95], [2.68, -2.45], [2.3, -2.75], [1.72, -3.3], [1.5, -4.2], [1.12, -10.5], [0, -10.5]].reverse().map(p => new THREE.Vector2(...p)), 64), steel);
  const band = new THREE.Mesh(new THREE.TorusGeometry(3.02, .15, 12, 96), std('#e0a83a', .28, .8, { emissive: '#4a2d08' }));
  band.rotation.x = Math.PI / 2;
  const collar = new THREE.Mesh(new THREE.TorusGeometry(2.7, .09, 10, 80), band.material);
  collar.rotation.x = Math.PI / 2; collar.position.y = -2.2;
  mic.add(body, band, collar);

  // Halo and sound rings: one billboard behind the moon
  const pulses = new Array(6).fill(-99);
  const haloU = { ...U, p: { value: pulses }, col: { value: C('#ffc968') } };
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(56, 56), new THREE.ShaderMaterial({
    uniforms: haloU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 v;void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 v;uniform float time,night,energy,p[6];uniform vec3 col;
      void main(){float r=length(v);float a=exp(-max(r-3.,0.)*.5)*(.22+.16*night+.3*energy);
      float an=atan(v.y,v.x);
      for(int i=0;i<6;i++){float t=time-p[i];if(t>0.&&t<4.){float R=3.+t*5.4+sin(an*9.+t*6.)*.12*t;
      a+=smoothstep(.14+.05*t,0.,abs(r-R))*pow(1.-t/4.,2.)*.85;}}
      gl_FragColor=vec4(col,a*smoothstep(28.,20.,r));
      #include <colorspace_fragment>
      }`
  }));
  scene.add(halo);

  // Audience
  const crowdPhones = { value: 0 };
  const crowd = createCrowd(U, crowdPhones, small);
  scene.add(crowd.group);

  // Marigold garlands round the stage
  const petals = [];
  for (let g = 0; g < 18; g++) for (let i = 0; i < 13; i++) {
    const t = (g + i / 13) / 18 * TAU, d = Math.sin(i / 13 * Math.PI) * .26;
    petals.push([Math.sin(t) * 4.98, .36 - d, Math.cos(t) * 4.98, i % 13 === 0 ? .15 : .1, g % 2]);
  }
  const garland = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ roughness: .9, emissive: '#4a1c00', flatShading: true }), petals.length);
  const gm = new THREE.Matrix4();
  petals.forEach(([x, y, z, k, c], i) => { garland.setMatrixAt(i, gm.makeScale(k, k, k).setPosition(x, y, z)); garland.setColorAt(i, C(c ? '#ff9a14' : '#ffc928')); });
  garland.frustumCulled = false; scene.add(garland);

  // Moving stage lights
  const beamGeo = new THREE.CylinderGeometry(.1, 2.3, 30, 72, 1, true).translate(0, -15, 0).rotateX(Math.PI);
  const beams = ['#ffcf73', '#5fd6c9', '#ff7a45', '#5fd6c9', '#ff7a45', '#ffcf73'].map((col, i) => {
    const m = new THREE.Mesh(beamGeo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { col: { value: C(col) }, on: { value: 0 } },
      vertexShader: 'varying float h;varying vec3 n,e;void main(){h=position.y/30.;n=normalMatrix*normal;vec4 p=modelViewMatrix*vec4(position,1.);e=-p.xyz;gl_Position=projectionMatrix*p;}',
      fragmentShader: `varying float h;varying vec3 n,e;uniform vec3 col;uniform float on;void main(){
        float f=pow(abs(dot(normalize(n),normalize(e))),2.2);gl_FragColor=vec4(col,on*f*pow(1.-clamp(h,0.,1.),1.7)*.62);
        #include <colorspace_fragment>
        }`
    }));
    const t = (i + .5) / 6 * TAU;
    m.position.set(Math.sin(t) * 6.4, .3, Math.cos(t) * 6.4 * .7 - 1.5); m.userData = { t, i };
    m.renderOrder = 2; scene.add(m); return m;
  });

  // Festoon lights
  const bulbs = [], wires = [], wireMat = new THREE.LineBasicMaterial({ color: '#0a1519' });
  const pole = new THREE.CylinderGeometry(.07, .1, 9.4, 8).translate(0, 4.7, 0), poleMat = std('#15262c', .8);
  const swag = (a, b, sag, n) => {
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, y = lerp(a[1], b[1], t) - sag * 4 * t * (1 - t);
      const p = [lerp(a[0], b[0], t), y, lerp(a[2], b[2], t)];
      pts.push(new THREE.Vector3(...p)); if (i && i < n) bulbs.push([p[0], y - .16, p[2]]);
    }
    wires.push(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wireMat));
  };
  const rows = [6.5, 11, 15.5, 20, 24.5, 29];
  rows.forEach((z, i) => {
    [-17, 17].forEach(x => { const p = new THREE.Mesh(pole, poleMat); p.position.set(x, 0, z); scene.add(p); if (rows[i + 1]) swag([x, 9.3, z], [x, 9.3, rows[i + 1]], .7, 7); });
    if (i > 2) swag([-17, 9.3, z], [17, 9.3, z], 1.5, 34); // open sky in front, canopy at the back
    if (i > 2 && rows[i + 1]) swag([-17, 9.3, z], [17, 9.3, rows[i + 1]], 1.8, 34);
  });
  wires.forEach(w => scene.add(w));

  const glow = (list, color, size, flicker) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(list.flat(), 3));
    g.setAttribute('k', new THREE.Float32BufferAttribute(list.map(() => Math.random()), 1));
    const u = { ...U, on: { value: 0 }, col: { value: C(color) }, size: { value: size }, px: { value: 1 } };
    const pts = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute float k;varying float a;uniform float time,on,size,px;void main(){
        a=smoothstep(k*.8,k*.8+.2,on)*(1.-${flicker.toFixed(2)}*(.5+.5*sin(time*(3.+k*7.)+k*60.)));
        vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(size*px/-p.z,70.*px/700.);}`,
      fragmentShader: `varying float a;uniform vec3 col;void main(){float r=length(gl_PointCoord-.5)*2.;
        float c=smoothstep(.3,.1,r)+pow(max(1.-r,0.),2.)*.7;gl_FragColor=vec4(mix(col,vec3(1.),smoothstep(.35,0.,r)*.6),c*a);
        #include <colorspace_fragment>
        }`
    }));
    pts.frustumCulled = false; scene.add(pts); return u;
  };
  const bulbU = glow(bulbs, '#ffb347', 1.25, .15);
  const phoneU = glow(crowd.phoneAt, '#dff3ff', .6, .35);
  const flameU = glow(flames, '#ff9a2e', 1.1, .4); flameU.on.value = 1;

  const drones = createDrones(small ? 2600 : 5200, still);
  drones.u.time = U.time; drones.mesh.material.uniforms.time = U.time;
  drones.mesh.renderOrder = 3; scene.add(drones.mesh);


  // --- driving ---
  let W, H, portrait, want = 0, cur = null, datePhase = null, wantPhase = .31, pulseI = 0, dirty = true;
  let name = 'text:MATHI', formKey = '', opening = still ? 1 : 0, first = true;
  const place = { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), scale: new THREE.Vector3(1, 1, 1) };
  const tq = new THREE.Quaternion(), tp = new THREE.Vector3(), ts = new THREE.Vector3(), v3 = new THREE.Vector3();
  const resize = () => {
    W = canvas.clientWidth; H = canvas.clientHeight; portrait = W / H < .95;
    renderer.setSize(W, H, false); camera.aspect = W / H; camera.fov = portrait ? 52 : 40;
    const px = H * renderer.getPixelRatio(); [bulbU, phoneU, flameU, drones.u].forEach(u => u.px.value = px);
    dirty = true;
  };
  resize(); new ResizeObserver(resize).observe(canvas);

  const ptr = { x: 0, y: 0, sx: 0, sy: 0 };
  const ray = new THREE.Raycaster(), v2 = new THREE.Vector2(), look = new THREE.Vector3();
  const hit = (x, y) => { v2.set(x / W * 2 - 1, 1 - y / H * 2); ray.setFromCamera(v2, camera); return ray.intersectObjects([moon, body]).length > 0; };

  let last = performance.now();
  function frame() {
    requestAnimationFrame(frame);
    const now = performance.now(), dt = Math.min((now - last) / 1000, .2); last = now;
    if (document.hidden || covered || (still && !dirty)) return;
    dirty = false;
    // Slow device: lower the resolution a step at a time until it keeps up.
    slow = dt > .03 && dt < .2 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 24 && ratio > .7) { ratio = Math.max(.7, ratio * .78); slow = 0; renderer.setPixelRatio(ratio); resize(); }
    if (!still) U.time.value += dt;
    cur = cur === null || still ? want : lerp(cur, want, 1 - Math.exp(-dt * 4));
    const i = Math.min(Math.floor(cur), KEYS.length - 2), f = cur - i, e = f * f * (3 - 2 * f);
    const A = KEYS[i], B = KEYS[i + 1], k = n => lerp(A[n], B[n], e);

    // Opening shot: dark ground, then dusk breaks while the moon rises
    opening = Math.min(1, opening + dt / 3.6);
    const o = cur > .4 ? 1 : 1 - Math.pow(1 - opening, 3), shut = 1 - o;
    U.night.value = Math.max(k('night'), shut); bulbU.on.value = k('bulbs') * o; phoneU.on.value = crowdPhones.value = k('phones');
    U.energy.value = still ? 0 : Math.max(0, U.energy.value - dt * .75);
    const n = U.night.value, en = U.energy.value;

    ptr.sx = lerp(ptr.sx, ptr.x, 1 - Math.exp(-dt * 3)); ptr.sy = lerp(ptr.sy, ptr.y, 1 - Math.exp(-dt * 3));
    const ang = k('a') * Math.PI / 180 + ptr.sx * .05 - shut * .5, r = k('r') * (portrait ? 1.3 : 1) + shut * 12;
    camera.position.set(Math.sin(ang) * r, k('h') + ptr.sy * .4 + shut * 5, Math.cos(ang) * r);
    camera.lookAt(look.set(0, k('ly'), k('lz')));
    camera.setViewOffset(W, H, portrait ? 0 : -k('sx') * W, portrait ? H * lerp(.25, .15, Math.min(1, cur)) * Math.min(1, k('sx') * 8) : 0, W, H);
    camera.updateMatrixWorld();

    mic.position.y = lerp(1.6, 8.4, k('rise')) - shut * 7 + (still ? 0 : Math.sin(U.time.value * .7) * .06);
    mic.rotation.y = U.time.value * .07;
    mic.scale.setScalar(1 + en * .035);
    halo.position.copy(mic.position); halo.quaternion.copy(camera.quaternion);
    const usesDate = datePhase !== null && cur > 6.3;
    const target = usesDate ? datePhase : k('phase');
    wantPhase = still ? target : lerp(wantPhase, target, 1 - Math.exp(-dt * 2.6));
    const p = wantPhase * TAU; moonU.sun.value.set(Math.sin(p), 0, -Math.cos(p));

    hemi.intensity = lerp(1.1, .34, n); sunset.intensity = lerp(2.4, 0, n);
    hemi.color.set('#8fb9b8').lerp(new THREE.Color('#3f6c78'), n);
    hemi.groundColor.set('#9a4a2c').lerp(new THREE.Color('#10232a'), n);
    moonLight.position.set(0, mic.position.y, 4.5); moonLight.intensity = 22 + n * 38 + en * 90;
    warm.intensity = bulbU.on.value * (20 + n * 45);
    kolamMat.opacity = .3 + .45 * n + en * .25;
    scene.fog.color.set('#7a5a4c').lerp(new THREE.Color('#0d2229'), Math.min(1, n * 1.5));
    beams.forEach(b => {
      const { t, i } = b.userData, T = U.time.value;
      b.material.uniforms.on.value = k('beams') * (.75 + en * .6);
      b.visible = k('beams') > .01;
      b.rotation.set(Math.cos(t) * .28 + Math.sin(T * .5 + i * 1.7) * .3, 0, -Math.sin(t) * .3 + Math.cos(T * .43 + i * 2.1) * .32);
    });

    // Drones follow the nearest section
    const near = KEYS[Math.round(cur)], key = near.form === 'name' ? name : near.form;
    if (key !== formKey && (still || opening > .25)) { if (drones.show(key)) first = true; formKey = key; }
    drones.tick(dt);
    drones.u.energy.value = en; drones.u.dim.value = near.form === 'scatter' ? .5 : 1;
    if (near.fw) {
      camera.updateProjectionMatrix();
      const D = 48, viewH = 2 * D * Math.tan(camera.fov * Math.PI / 360), viewW = viewH * camera.aspect;
      const w = Math.min(viewW * (portrait ? .84 : near.fw), viewH * .23 / drones.ratio);
      v3.set(portrait ? 0 : near.nx, portrait ? .62 : near.ny, .5).unproject(camera).sub(camera.position).normalize();
      const fwd = camera.getWorldDirection(tp).dot(v3);
      tp.copy(camera.position).addScaledVector(v3, D / fwd); tq.copy(camera.quaternion); ts.setScalar(w);
    } else if (near.form === 'ring') { tp.copy(mic.position); tq.setFromEuler(new THREE.Euler(.32, U.time.value * .12, .3)); ts.setScalar(1); }
    else { tp.set(0, 0, 0); tq.identity(); ts.setScalar(1); }
    const s = first || still ? 1 : 1 - Math.exp(-dt * 5); first = false;
    place.pos.lerp(tp, s); place.quat.slerp(tq, s); place.scale.lerp(ts, s);
    drones.u.m.value.compose(place.pos, place.quat, place.scale);

    renderer.render(scene, camera);
  }
  frame();

  return {
    hit,
    scrollTo(v) { if (v !== want) { want = v; dirty = true; } },
    setCovered(v) { covered = v; },
    setName(t) { name = 'text:' + t; dirty = true; },
    fontsReady() { drones.forget(); dirty = true; },
    setPhase(v) { datePhase = v; dirty = true; },
    point(x, y) { if (!still) { ptr.x = x / W * 2 - 1; ptr.y = 1 - y / H * 2; } },
    pulse() { if (still) return; pulses[pulseI++ % 6] = U.time.value; U.energy.value = 1; }
  };
}

// Kolam: looping lines round a ring of dots, drawn once to a texture.
function kolam() {
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'); g.translate(S / 2, S / 2);
  g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = 5; g.lineCap = 'round';
  const R = S / 2, N = 24;
  [[.82, .1, 0], [.82, .1, Math.PI]].forEach(([r, a, ph]) => {
    g.beginPath();
    for (let i = 0; i <= 1440; i++) { const t = i / 1440 * TAU, q = R * (r + a * Math.sin(t * N / 2 + ph)); g.lineTo(Math.cos(t) * q, Math.sin(t) * q); }
    g.stroke();
  });
  for (let i = 0; i < N; i++) {
    const t = i / N * TAU, x = Math.cos(t), y = Math.sin(t);
    if (i % 2) for (const r of [.78, .82, .86]) { g.beginPath(); g.arc(x * R * r, y * R * r, 5, 0, TAU); g.fill(); }
    g.save(); g.rotate(t); g.beginPath(); g.ellipse(R * .945, 0, R * .035, R * .05, 0, 0, TAU); g.stroke();
    g.beginPath(); g.arc(R * .945, 0, 5, 0, TAU); g.fill(); g.restore();
  }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; return t;
}
