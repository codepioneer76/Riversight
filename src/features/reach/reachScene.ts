import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { DEPTH_CLASSES, DEPTH_LIMITS } from '@/lib/reach/depthScale';
import type { NavigationResult } from '@/lib/reach/navigation';
import { planPoint, spurAxis, spurGeometry, type Spur } from '@/lib/reach/spur';
import { levelAt, nearestStation, type Reach } from '@/lib/reach/reach';
import { REACH } from '@/lib/reach/syntheticReach';

export interface SceneView {
  stage: number;
  fall: number;
  station: number;
  exaggeration: number;
  water: boolean;
  mesh: boolean;
  navigation: NavigationResult | null;
  required: number;
  spurs: Spur[];
}
/** What lies under the pointer on the surveyed bed. */
export interface GroundReading { chainage: number; across: number; elevation: number; depth: number }
export interface SceneEvents { onStation: (i: number) => void; onSpur: (id: string) => void; onHover: (r: GroundReading | null) => void; /** The browser took the graphics memory away, for example after the computer slept. */ onLost: () => void }
export type CameraPreset = 'overview' | 'plan' | 'upstream' | 'section';
export interface ReachScene {
  update: (v: SceneView) => void;
  camera: (p: CameraPreset) => void;
  orbit: (degrees: number, zoom: number) => void;
  /** The view as a PNG picture. */
  picture: () => string;
  dispose: () => void;
}

/** Throws when WebGL is not available. Draws only when something changes, so it costs nothing at rest. */
export function createReachScene(host: HTMLElement, source: Reach, on: SceneEvents): ReachScene {
  const reach = source.stations;
  const range = (v: number[]) => [Math.min(...v), Math.max(...v)];
  const [xa, xb] = range(reach.map((s) => s.x)), [ya, yb] = range(reach.map((s) => s.y));
  const cx = (xa + xb) / 2, cy = (ya + yb) / 2;
  /** Marks, camera and margins are sized for the synthetic reach and scale with the reach shown. */
  const k = (source.synthetic ? Math.max(xb - xa, yb - ya) : source.length + 2 * source.width) / 5000;
  /** Width of drawn ground on each side of the survey, m. */
  const MARGIN = source.width * 0.64;
  /** Heights are drawn from here, so a survey far above sea level is not lifted off the scene. */
  const datum = source.start;
  /** Plan metres to scene units: x east, y up, z south. */
  const place = ([x, y]: [number, number], up: number) => new THREE.Vector3(x - cx, up, cy - y);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.display = 'block';
  host.append(canvas);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 10 * k, 40000 * k);
  const controls = new OrbitControls(camera, canvas);
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.minDistance = 150 * k;
  controls.maxDistance = 14000 * k;
  scene.add(new THREE.HemisphereLight(undefined, undefined, 1.5));
  const sun = new THREE.DirectionalLight(undefined, 2.2);
  sun.position.set(-0.6, 1, 0.5);
  scene.add(sun);

  let view: SceneView | null = null;
  let frame = 0;
  const draw = () => { frame ||= requestAnimationFrame(() => { frame = 0; renderer.render(scene, camera); }); };
  controls.addEventListener('change', draw);

  // Ground: one vertex for each surveyed point.
  const { across } = REACH;
  const ground = new THREE.BufferGeometry();
  const count = reach.length * across;
  ground.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  ground.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  const index: number[] = [];
  for (let i = 1; i < reach.length; i++) for (let j = 1; j < across; j++) {
    const a = (i - 1) * across + j - 1, b = a + 1, c = i * across + j - 1, d = c + 1;
    index.push(a, b, d, a, d, c);
  }
  ground.setIndex(index);
  const terrain = new THREE.Mesh(ground, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }));
  const wire = new THREE.Mesh(ground, new THREE.MeshBasicMaterial({ wireframe: true, transparent: true, opacity: 0.22 }));
  const water = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.3, roughness: 0.25, side: THREE.DoubleSide, depthWrite: false }));
  // Drawn ground beyond the survey, and the cut faces of the block. Only there to make the shape readable.
  const block = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide, flatShading: true }));
  const plain = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide }));
  const extras = new THREE.Group();
  scene.add(terrain, wire, water, block, plain, extras);

  const strip = (rows: Array<[THREE.Vector3, THREE.Vector3]>) => {
    const g = new THREE.BufferGeometry().setFromPoints(rows.flat());
    g.setIndex(rows.slice(1).flatMap((_, i) => [2 * i, 2 * i + 1, 2 * i + 3, 2 * i, 2 * i + 3, 2 * i + 2]));
    g.computeVertexNormals();
    return g;
  };
  const join = (...parts: THREE.BufferGeometry[]) => {
    const g = mergeGeometries(parts);
    parts.forEach((x) => x.dispose());
    return g;
  };
  const clear = () => { for (const o of [...extras.children] as THREE.Mesh[]) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); extras.remove(o); } };

  const update = (v: SceneView) => {
    view = v;
    const css = getComputedStyle(document.documentElement);
    const token = (n: string) => new THREE.Color(css.getPropertyValue(n).trim());
    const level = (s: (typeof reach)[number]) => levelAt(reach, s, v.stage, v.fall);
    const up = (e: number) => (e - datum) * v.exaggeration;
    scene.background = token('--rs-canvas');
    const ramp = DEPTH_CLASSES.map((c) => token(c.token));
    const mids = [0, ...DEPTH_LIMITS.map((l, i) => (l + (DEPTH_LIMITS[i - 1] ?? 0)) / 2), 7];
    const position = ground.getAttribute('position'), color = ground.getAttribute('color'), c = new THREE.Color();
    reach.forEach((s, i) => (s.mesh ?? s.section).forEach((p, j) => {
      const at = place(planPoint(s, p.distance), up(p.elevation)), n = i * across + j, depth = level(s) - p.elevation;
      position.setXYZ(n, at.x, at.y, at.z);
      if (depth <= 0) c.copy(ramp[0]);
      else {
        const k = Math.max(1, mids.findLastIndex((m) => m <= depth));
        const t = k + 1 < mids.length ? Math.min(1, Math.max(0, (depth - mids[k]) / (mids[k + 1] - mids[k]))) : 0;
        c.copy(ramp[k]).lerp(ramp[Math.min(ramp.length - 1, k + 1)], t);
      }
      color.setXYZ(n, c.r, c.g, c.b);
    }));
    position.needsUpdate = color.needsUpdate = true;
    ground.computeVertexNormals();
    ground.computeBoundingSphere();
    wire.visible = v.mesh;
    (wire.material as THREE.MeshBasicMaterial).color = token('--rs-ink');

    const edge = (side: 0 | 1, out: number, e: number | null) => reach.map((r) => { const q = r.section[side ? r.section.length - 1 : 0]; return place(planPoint(r, q.distance + (side ? out : -out)), up(e ?? q.elevation)); });
    const base = source.bed[0] - 1.5;
    const pairs = (a: THREE.Vector3[], b: THREE.Vector3[]) => a.map((x, i): [THREE.Vector3, THREE.Vector3] => [x, b[i]]);
    const end = (i: number) => { const r = reach[i]; const top = [edge(0, MARGIN, null)[i], ...(r.mesh ?? r.section).map((q) => place(planPoint(r, q.distance), up(q.elevation))), edge(1, MARGIN, null)[i]]; return pairs(top, top.map((t) => t.clone().setY(up(base)))); };
    plain.geometry.dispose();
    plain.geometry = join(strip(pairs(edge(0, 0, null), edge(0, MARGIN, null))), strip(pairs(edge(1, 0, null), edge(1, MARGIN, null))));
    plain.material.color = ramp[0].clone().multiplyScalar(0.8);
    block.geometry.dispose();
    block.geometry = join(strip(pairs(edge(0, MARGIN, null), edge(0, MARGIN, base))), strip(pairs(edge(1, MARGIN, null), edge(1, MARGIN, base))), strip(end(0)), strip(end(reach.length - 1)));
    block.material.color = ramp[0].clone().multiplyScalar(0.45);

    water.visible = v.water;
    water.geometry.dispose();
    water.geometry = strip(reach.map((s) => [place(planPoint(s, s.section[0].distance), up(level(s))), place(planPoint(s, s.section[s.section.length - 1].distance), up(level(s)))]));
    (water.material as THREE.MeshStandardMaterial).color = token('--rs-series-1');

    clear();
    const s = reach[v.station];
    const lift = 6 * k;
    const line = new THREE.CatmullRomCurve3(s.section.map((p) => place(planPoint(s, p.distance), up(Math.max(p.elevation, v.water ? level(s) : -Infinity)) + lift)), false, 'centripetal');
    extras.add(new THREE.Mesh(new THREE.TubeGeometry(line, 120, 7 * k, 6), new THREE.MeshBasicMaterial({ color: token('--rs-series-2') })));
    const every = Math.max(1, Math.round(reach.length / 6));
    for (let i = Math.floor(every / 2); i < reach.length; i += every) {
      const r = reach[i], cone = new THREE.Mesh(new THREE.ConeGeometry(17 * k, 78 * k, 4), new THREE.MeshBasicMaterial({ color: token('--rs-ink') }));
      cone.position.copy(place([r.x, r.y], up(level(r)) + 24 * k));
      cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-r.ny, 0, -r.nx));
      extras.add(cone);
    }
    if (v.navigation) {
      const { profile } = v.navigation;
      for (const short of [false, true]) {
        const pieces = profile.slice(1).flatMap((b, i) => { const a = profile[i]; return (a.depth < v.required || b.depth < v.required) === short ? [[a, b]] : []; });
        if (pieces.length === 0) continue;
        const pts = pieces.flatMap(([a, b]) => { const q = (p: typeof a, d: number) => place(planPoint(reach[p.index], d), up(level(reach[p.index])) + 4 * k); return [q(a, a.from), q(a, a.to), q(b, b.to), q(a, a.from), q(b, b.to), q(b, b.from)]; });
        extras.add(new THREE.Mesh(new THREE.BufferGeometry().setFromPoints(pts), new THREE.MeshBasicMaterial({ color: token(short ? '--rs-crit' : '--rs-ok'), transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false })));
      }
    }
    for (const spur of v.spurs) {
      const g = spurGeometry(spur, level(reach[nearestStation(reach, spur.chainage)]), reach);
      if (!g) continue;
      const [a, b] = spurAxis(spur, g).map((p) => place(p, 0));
      const low = Math.min(...g.station.section.map((p) => p.elevation)) - 0.5;
      const wall = new THREE.Mesh(new THREE.BoxGeometry(a.distanceTo(b), (spur.crest - low) * v.exaggeration, Math.max(spur.crestWidth, 4)), new THREE.MeshStandardMaterial({ color: token('--rs-unverified'), roughness: 0.9 }));
      wall.position.copy(a).lerp(b, 0.5).setY(up((spur.crest + low) / 2));
      wall.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x);
      wall.userData.spur = spur.id;
      extras.add(wall);
    }
    draw();
  };

  const setCamera = (preset: CameraPreset) => {
    const s = reach[view?.station ?? 0], here = place([s.x, s.y], 0);
    const down = new THREE.Vector3(-s.ny, 0, -s.nx);
    const wide = Math.max(1, 1.75 / camera.aspect);
    const [eye, target] = {
      overview: [new THREE.Vector3(-3150, 2500, 3000).multiplyScalar(wide * k), new THREE.Vector3(-330, -150, 60).multiplyScalar(k)],
      plan: [new THREE.Vector3(0, 4700 * wide * k, 1), new THREE.Vector3()],
      upstream: [place([reach[0].x, reach[0].y], 0).add(new THREE.Vector3(-900, 650, 250).multiplyScalar(k)), place([reach[Math.floor(reach.length / 5)].x, reach[Math.floor(reach.length / 5)].y], 0)],
      section: [here.clone().addScaledVector(down, -620 * k).setY(300 * k), here],
    }[preset];
    camera.position.copy(eye);
    controls.target.copy(target);
    controls.update();
    draw();
  };
  const orbit = (degrees: number, zoom: number) => {
    const arm = camera.position.clone().sub(controls.target).applyAxisAngle(new THREE.Vector3(0, 1, 0), (degrees * Math.PI) / 180).multiplyScalar(zoom);
    camera.position.copy(controls.target).add(arm);
    controls.update();
    draw();
  };

  const ray = new THREE.Raycaster();
  const aim = (e: PointerEvent) => { const r = canvas.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera); };
  /** Reads the bed at the exact place that was hit, between the drawn points. */
  const readGround = (): GroundReading | null => {
    const hit = ray.intersectObject(terrain)[0];
    if (!hit?.face || !hit.barycoord || !view) return null;
    const weights = [hit.barycoord.x, hit.barycoord.y, hit.barycoord.z], out = { chainage: 0, across: 0, elevation: 0 };
    [hit.face.a, hit.face.b, hit.face.c].forEach((n, i) => { const s = reach[Math.floor(n / across)], p = (s.mesh ?? s.section)[n % across]; out.chainage += weights[i] * s.chainage; out.across += weights[i] * p.distance; out.elevation += weights[i] * p.elevation; });
    return { ...out, depth: levelAt(reach, out, view.stage, view.fall) - out.elevation };
  };
  let hovering = 0;
  const onMove = (e: PointerEvent) => { if (e.buttons || hovering) return; hovering = requestAnimationFrame(() => { hovering = 0; aim(e); on.onHover(readGround()); }); };
  const onLeave = () => on.onHover(null);
  const onLost = (e: Event) => { e.preventDefault(); on.onLost(); };
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerleave', onLeave);
  canvas.addEventListener('webglcontextlost', onLost);
  let down: [number, number] | null = null;
  const onDown = (e: PointerEvent) => { down = [e.clientX, e.clientY]; };
  const onUp = (e: PointerEvent) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 4) return;
    aim(e);
    const hit = ray.intersectObject(terrain)[0], wall = ray.intersectObjects(extras.children).find((h) => h.object.userData.spur);
    if (wall && (!hit || wall.distance < hit.distance + 60 * k)) on.onSpur(wall.object.userData.spur as string);
    else if (hit?.face) on.onStation(Math.floor(hit.face.a / across));
  };
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointerup', onUp);

  let started = false;
  const observer = new ResizeObserver(([e]) => {
    const { width, height } = e.contentRect;
    if (width === 0 || height === 0) return;
    renderer.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    if (!started) { started = true; setCamera('overview'); }
    renderer.render(scene, camera);
  });
  observer.observe(host);

  return {
    update, camera: setCamera, orbit,
    picture() { renderer.render(scene, camera); return canvas.toDataURL('image/png'); },
    dispose() {
      observer.disconnect();
      cancelAnimationFrame(frame);
      cancelAnimationFrame(hovering);
      canvas.removeEventListener('webglcontextlost', onLost);
      controls.dispose();
      clear();
      for (const m of [terrain, wire, water, block, plain]) { m.geometry.dispose(); m.material.dispose(); }
      renderer.dispose();
      canvas.remove();
    },
  };
}
