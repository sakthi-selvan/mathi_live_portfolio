// A drone light show: N lights that fly between formations.
import * as THREE from 'three';

const TAU = Math.PI * 2;

// Turn text into evenly spaced points, 1 unit wide, centred on 0.
function textPoints(text, n) {
  const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true });
  const font = "800 200px Anek, 'Nirmala UI', 'Noto Sans Tamil', sans-serif";
  g.font = font;
  const w = Math.min(2600, Math.ceil(g.measureText(text).width) + 60);
  c.width = w; c.height = 340;
  g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff';
  g.fillText(text, w / 2, 178, w - 40);
  const d = g.getImageData(0, 0, w, 340).data;
  let area = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 128) area++;
  if (!area) return null;
  const step = Math.max(2, Math.sqrt(area / n)), pts = [];
  for (let y = 0, r = 0; y < 340; y += step, r++) for (let x = (r % 2) * step / 2; x < w; x += step) {
    if (d[((y | 0) * w + (x | 0)) * 4 + 3] > 128) pts.push([(x - w / 2) / w, (170 - y) / w, 0]);
  }
  // Centre on the ink itself: Tamil letters reach well above and below the line.
  let hi = -9, lo = 9; for (const p of pts) { hi = Math.max(hi, p[1]); lo = Math.min(lo, p[1]); }
  for (const p of pts) p[1] -= (hi + lo) / 2;
  return { pts, ratio: hi - lo };
}

const SHAPES = {
  // Tilted rings round the moon
  ring: n => Array.from({ length: n }, (_, i) => {
    const band = i % 5, t = i / n * TAU * 5 + band, r = 4.5 + band * .42;
    return [Math.cos(t) * r, Math.sin(t * 8 + band) * .12, Math.sin(t) * r];
  }),
  // Bars of an equaliser, one unit wide
  bars: n => {
    const cols = 38, per = Math.floor(n / cols);
    return Array.from({ length: n }, (_, i) => {
      const k = i % cols, v = Math.floor(i / cols) / per - .5, u = k / (cols - 1) - .5;
      const h = .1 + .36 * Math.exp(-u * u * 9) * (.55 + .45 * Math.abs(Math.sin(k * 1.9)));
      return [u + ((i / cols | 0) % 2 - .5) * .007, v * h, 0];
    });
  },
  // Loose stars across the sky
  scatter: n => Array.from({ length: n }, () => {
    const t = Math.random() * TAU, y = .12 + Math.random() * .8, r = Math.sqrt(1 - y * y) * 60;
    return [Math.cos(t) * r, y * 60, Math.sin(t) * r];
  })
};

export function createDrones(n, still) {
  const from = new Float32Array(n * 3), to = new Float32Array(n * 3), seed = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    seed[i] = Math.random();
    const a = (Math.random() - .5) * 1.9, r = 9 + Math.random() * 14;
    from.set([Math.sin(a) * r, .5, Math.cos(a) * r], i * 3); // they start among the audience
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(from, 3));
  g.setAttribute('to', new THREE.BufferAttribute(to, 3));
  g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  const u = {
    time: { value: 0 }, go: { value: 0 }, m: { value: new THREE.Matrix4() }, wave: { value: 0 }, energy: { value: 0 },
    px: { value: 1 }, dim: { value: 1 }, c1: { value: new THREE.Color('#ffc945') }, c2: { value: new THREE.Color('#ff6a32') }
  };
  const mesh = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, // plain blending, so packed lights stay gold instead of burning to white
    vertexShader: `attribute vec3 to;attribute float seed;uniform float time,go,wave,energy,px,dim;uniform mat4 m;varying float a,k;
      void main(){
        float t=clamp((go-seed*.35)/.65,0.,1.);t=t*t*t*(t*(t*6.-15.)+10.);
        vec3 q=to;q.y*=1.+wave*(.32*sin(time*5.+q.x*23.)+.25*sin(time*7.7-q.x*41.)+energy*.5);
        vec3 b=(m*vec4(q,1.)).xyz,p=mix(position,b,t);
        float f=sin(t*3.14159);
        p+=f*vec3(sin(seed*91.+t*5.)*5.,4.+seed*5.,cos(seed*57.+t*4.)*5.);
        p+=.05*vec3(sin(time*1.3+seed*60.),cos(time*1.1+seed*80.),0.);
        vec4 v=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;
        gl_PointSize=max(2.,px*.36/-v.z)*(1.+energy*.5);
        k=clamp(q.x+.5,0.,1.);a=dim*(.72+.28*sin(time*2.+seed*90.))*(1.+energy*.6);}`,
    fragmentShader: `uniform vec3 c1,c2;varying float a,k;void main(){float r=length(gl_PointCoord-.5)*2.;
      float c=smoothstep(.62,.2,r)+pow(max(1.-r,0.),2.)*.5;gl_FragColor=vec4(mix(mix(c1,c2,k),vec3(1.,.95,.8),smoothstep(.3,0.,r)*.55),min(1.,c)*a);
      #include <colorspace_fragment>
      }`
  }));
  mesh.frustumCulled = false;

  const cache = new Map(), v = new THREE.Vector3();
  let current = '', ratio = .2;
  const points = key => {
    if (cache.has(key)) return cache.get(key);
    const s = SHAPES[key] ? { pts: SHAPES[key](n), ratio: .45 } : textPoints(key.slice(5), n);
    if (cache.size > 24) cache.delete(cache.keys().next().value);
    cache.set(key, s); return s;
  };
  // Where drone i is right now, so a new flight starts from there.
  const bake = () => {
    const go = u.go.value;
    for (let i = 0; i < n; i++) {
      let t = Math.min(1, Math.max(0, (go - seed[i] * .35) / .65)); t = t * t * t * (t * (t * 6 - 15) + 10);
      v.fromArray(to, i * 3).applyMatrix4(u.m.value);
      const f = Math.sin(t * Math.PI), j = i * 3, s = seed[i];
      from[j] += (v.x - from[j]) * t + f * Math.sin(s * 91 + t * 5) * 5;
      from[j + 1] += (v.y - from[j + 1]) * t + f * (4 + s * 5);
      from[j + 2] += (v.z - from[j + 2]) * t + f * Math.cos(s * 57 + t * 4) * 5;
    }
  };
  return {
    mesh, u, get ratio() { return ratio; },
    // key: 'ring', 'bars', 'scatter' or 'text:...'
    show(key) {
      if (key === current) return false;
      const s = points(key); if (!s) return false;
      if (current) bake();
      current = key; ratio = s.ratio;
      for (let i = 0; i < n; i++) to.set(s.pts[(i * 7919) % s.pts.length], i * 3);
      g.attributes.position.needsUpdate = g.attributes.to.needsUpdate = true;
      u.wave.value = key === 'bars' ? 1 : 0;
      u.go.value = still ? 1 : 0;
      return true;
    },
    tick(dt) { u.go.value = Math.min(1, u.go.value + dt / 2.3); },
    forget() { cache.clear(); }
  };
}
