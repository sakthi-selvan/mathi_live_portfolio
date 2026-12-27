// The audience: seated people seen mostly from behind, facing the stage (-z).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const paint = (g, hex) => {
  const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv');
  return g.index ? g.toNonIndexed() : g;
};
const ball = (r, x, y, z, sy = 1, d = 9) => new THREE.SphereGeometry(r, d, d - 2).scale(1, sy, 1).translate(x, y, z);

export function createCrowd(U, phones, small) {
  const torso = paint(new THREE.LatheGeometry([[.3, 0], [.25, .2], [.27, .5], [.33, .76], [.3, .87], [.16, .95], [.08, .98]].map(p => new THREE.Vector2(...p)), 10).scale(1, 1, .62), '#ffffff');
  const chair = mergeGeometries([
    paint(new THREE.CapsuleGeometry(.29, .34, 3, 10).scale(1, 1, .16).translate(0, .5, .27), '#d8cfbd'),
    paint(new THREE.BoxGeometry(.6, .09, .05).translate(0, .52, .33), '#8c1f38')
  ]);
  const neck = () => paint(new THREE.CylinderGeometry(.07, .08, .16, 10).translate(0, 1, 0), '#6d4128');
  const face = () => paint(ball(.145, 0, 1.19, -.015, 1.2), '#7a4a2e');
  const man = mergeGeometries([neck(), face(), paint(ball(.152, 0, 1.23, .025, 1.08), '#0d0b0c')]);
  const jasmine = paint(new THREE.TorusGeometry(.082, .022, 4, 9).translate(0, 1.17, .205), '#e9dfc6');
  const woman = mergeGeometries([neck(), face(), paint(ball(.155, 0, 1.22, .03, 1.1), '#0d0b0c'), paint(ball(.088, 0, 1.17, .18), '#0d0b0c'), jasmine]);
  const arm = paint(new THREE.CapsuleGeometry(.05, .62, 2, 5).translate(0, .34, 0), '#7a4a2e');

  const seats = [];
  const end = small ? 19 : 25;
  for (let r = 8.6; r < end; r += 1.35) for (let t = -1; t <= 1; t += .82 / r) {
    const x = Math.sin(t) * r;
    if (Math.abs(x) < 1.25 || Math.random() < .06) continue;
    seats.push({ x: x + (Math.random() - .5) * .1, z: Math.cos(t) * r, t, s: .93 + Math.random() * .14, w: Math.random() < .5, up: Math.random() < .42 });
  }
  const cloth = {
    w: ['#a5174f', '#0f7a6c', '#d2601a', '#6f1f7a', '#c99a1e', '#b3202c', '#1d4f8f'],
    m: ['#d9d6cb', '#c5cfcb', '#2c4a5e', '#8a5a3a', '#3f5a4a', '#e2d9c0', '#5b2b33']
  };
  const sway = lift => s => {
    Object.assign(s.uniforms, { time: U.time, energy: U.energy, phones });
    s.vertexShader = 'uniform float time,energy,phones;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float ph=instanceMatrix[3].x*.6+instanceMatrix[3].z*.3,hy=position.y${lift ? '+.8' : ''};
      ${lift ? 'transformed*=phones;transformed.x+=sin(time*1.9+ph)*.2*position.y*phones;' : ''}
      transformed.x+=sin(time*1.9+ph)*(.018+.05*phones+.05*energy)*hy;
      transformed.y+=abs(sin(time*3.+ph*2.))*.07*energy;`);
  };
  const group = new THREE.Group(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), m = new THREE.Matrix4();
  const add = (geo, list, color, lift, off) => {
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82 });
    mat.onBeforeCompile = sway(lift); mat.customProgramCacheKey = () => lift ? 'arm' : 'body';
    const mesh = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((p, i) => {
      const o = off ? off.clone().applyAxisAngle(Y, p.t) : new THREE.Vector3();
      mesh.setMatrixAt(i, m.compose(new THREE.Vector3(p.x + o.x, o.y, p.z + o.z), q.setFromAxisAngle(Y, p.t), new THREE.Vector3(p.s, p.s, p.s)));
      if (color) mesh.setColorAt(i, new THREE.Color(color(p)));
    });
    mesh.frustumCulled = false; group.add(mesh);
  };
  const pick = a => a[Math.random() * a.length | 0];
  add(torso, seats, p => pick(p.w ? cloth.w : cloth.m));
  add(woman, seats.filter(p => p.w)); add(man, seats.filter(p => !p.w));
  add(chair, seats);
  const raised = seats.filter(p => p.up);
  add(arm, raised, null, true, new THREE.Vector3(.27, .82, 0));
  return { group, phoneAt: raised.map(p => [p.x + Math.cos(p.t) * .27, 1.62, p.z - Math.sin(p.t) * .27]) };
}
