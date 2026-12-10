/* Буква «М» из 12 деталей: одна деталь на занятие. Без WebGL остаётся плоская схема. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const canvas = document.getElementById('gl');
const box = document.getElementById('stage');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

function init() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, .1, 100);

  scene.add(new THREE.HemisphereLight(0xffffff, 0xd9a6c3, 2.2));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(3, 6, 7);
  scene.add(sun);

  const COLORS = ['#591157', '#651358', '#72155a', '#7e165c', '#a31863', '#ab1965', '#b21966', '#b91967', '#8c2f86', '#9b3a93', '#8c2f86', '#f2b829'];
  const POS = [[-2, 0], [-2, 1], [-2, 2], [-2, 3], [2, 0], [2, 1], [2, 2], [2, 3], [-1, 2.45], [0, 1.65], [1, 2.45], [0, 4]];

  const group = new THREE.Group();
  scene.add(group);
  const geo = new RoundedBoxGeometry(.96, .96, .96, 4, .13);
  const edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(.9, .9, .9));

  const label = n => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = n === 12 ? '#2b1029' : '#fff';
    g.font = '700 62px Unbounded, Arial';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(n, 64, 68);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };

  const items = POS.map(([x, y], i) => {
    const home = new THREE.Vector3(x * 1.02, (y - 2) * 1.02, 0);
    const ghost = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: 0xb9588a, transparent: true, opacity: .45 }));
    ghost.position.copy(home);
    group.add(ghost);
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: COLORS[i], roughness: .42 }));
    const face = new THREE.Mesh(new THREE.PlaneGeometry(.7, .7), new THREE.MeshBasicMaterial({ map: label(i + 1), transparent: true }));
    face.position.z = .485;
    mesh.add(face);
    mesh.userData.i = i;
    group.add(mesh);
    const from = new THREE.Vector3(home.x * 1.9 + (i % 2 ? 1.5 : -1.5), home.y + 6, 3);
    return { mesh, ghost, home, from, p: 0, v: 0, t: 0 };
  });

  let done = window.teensDone || 0;
  let rx = .12, ry = -.42, userY = 0, userX = 0, drag = null, moved = 0, visible = false, raf = 0, last = 0;

  const apply = () => items.forEach((it, i) => { it.t = i < done ? 1 : 0; });
  apply();
  addEventListener('teens:step', e => { done = e.detail; apply(); wake(); });

  const resize = () => {
    const w = box.clientWidth, h = box.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const half = Math.tan(camera.fov * Math.PI / 360);
    camera.position.set(0, 0, Math.max(3.9 / half, 3.7 / (half * camera.aspect)));
    camera.updateProjectionMatrix();
    wake();
  };

  const frame = now => {
    raf = 0;
    const dt = Math.min(.033, (now - last) / 1000 || .016);
    last = now;
    let busy = false;
    items.forEach(it => {
      if (reduce) { it.p = it.t; it.v = 0; }
      else {
        it.v += ((it.t - it.p) * 130 - it.v * 15) * dt;
        it.p += it.v * dt;
      }
      if (Math.abs(it.t - it.p) > .001 || Math.abs(it.v) > .001) busy = true;
      it.mesh.visible = it.p > .02;
      it.mesh.position.lerpVectors(it.from, it.home, it.p);
      it.mesh.rotation.set((1 - it.p) * 2.2, (1 - it.p) * -1.6, 0);
      it.mesh.scale.setScalar(Math.max(.01, Math.min(1.08, .4 + it.p * .6)));
      it.ghost.visible = it.p < .9;
    });
    const sway = reduce ? 0 : Math.sin(now / 2600) * .09;
    const ty = -.42 + done / 12 * .62 + userY + sway;
    ry += (ty - ry) * .07;
    rx += (.12 + userX - rx) * .07;
    group.rotation.set(rx, ry, 0);
    renderer.render(scene, camera);
    if (visible && !document.hidden && (busy || !reduce || drag)) wake();
  };
  function wake() { if (!raf) raf = requestAnimationFrame(frame); }

  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) wake(); }).observe(box);
  new ResizeObserver(resize).observe(box);
  document.addEventListener('visibilitychange', wake);

  canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, uy: userY, ux: userX }; moved = 0; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    moved = Math.max(moved, Math.abs(dx) + Math.abs(dy));
    userY = drag.uy + dx * .008;
    userX = Math.max(-.5, Math.min(.5, drag.ux + dy * .004));
    wake();
  });
  const ray = new THREE.Raycaster();
  canvas.addEventListener('pointerup', e => {
    drag = null;
    if (moved > 6) return;
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1), camera);
    const hit = ray.intersectObjects(items.filter(i => i.mesh.visible).map(i => i.mesh), false)[0];
    if (hit) dispatchEvent(new CustomEvent('teens:pick', { detail: hit.object.userData.i }));
  });
  canvas.addEventListener('pointercancel', () => { drag = null; });

  box.parentElement.classList.add('has3d');
  resize();
}

try {
  await Promise.race([document.fonts.load('700 62px Unbounded'), new Promise(r => setTimeout(r, 1500))]);
  init();
} catch (e) {
  canvas.style.display = 'none';
}
