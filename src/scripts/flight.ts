import * as THREE from 'three';
import { FAKE } from '../data/trip';

export type CaptionKind = 'normal' | 'big' | 'alert' | 'twist';

interface Opts {
  canvas: HTMLCanvasElement;
  labels: HTMLElement;
  base: string;
  caption: (html: string, kind?: CaptionKind) => void;
  onProgress: (p: number) => void;
  onTwist: () => void;
  onReveal: () => void;
  /** pytanie przy STOP – lot czeka, aż się rozwiąże (odpowiedź NIE) */
  ask: () => Promise<void>;
}

const WAW = { lat: 52.1657, lon: 20.9671 };
const ZRH = { lat: 47.4581, lon: 8.5555 };
const R = 1;

function ll(lat: number, lon: number, r = R) {
  const phi = THREE.MathUtils.degToRad(90 - lat);
  const th = THREE.MathUtils.degToRad(lon + 180);
  return new THREE.Vector3(-r * Math.sin(phi) * Math.cos(th), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(th));
}
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
/** start z rozpędem, potem stała prędkość – i nagłe zatrzymanie na końcu */
const takeoff = (t: number) => (t < 0.15 ? (t * t) / 0.3 : 0.075 + (t - 0.15) * (0.925 / 0.85));

/* ── oś czasu (sekundy) ─────────────────────────────── */
const T = {
  intro: 4.5, // najazd kamery na Warszawę
  leg1: 17, // „lot do Palermo”
  stop: 7, // STOP! / chwila… / PYTANIE (pauza) / zmiana kursu
  leg2: 10, // prawdziwy kurs
  land: 1.6, // przyziemienie: Zurych zapala się na mapie, potem wielkie odsłonięcie
};
const ASK_AT = 3.4, TWIST_AT = 4.9;
const t1 = T.intro, t2 = t1 + T.leg1, t3 = t2 + T.stop, t4 = t3 + T.leg2, t5 = t4 + T.land;

const CAPTIONS: [number, string, CaptionKind?][] = [
  [0.6, 'Zapnij pasy, Wiktoria ✈️'],
  [t1 + 0.4, `Kierunek: <b>${FAKE.city.toUpperCase()}</b> 🇮🇹`, 'big'],
  [t1 + 4.8, 'Mamma mia… już czuć cannoli 🤌'],
  [t1 + 9.2, 'Za oknem chmury, a w głowie granita 🍧'],
  [t1 + 13.4, 'Sycylia coraz bliżej… 🍋☀️'],
  [t2, 'STOP! ✋', 'alert'],
  [t2 + 1.8, 'Chwila… coś tu się nie zgadza 🤔'],
  // t2 + ASK_AT: pytanie „Czy na pewno…?” – zegar stoi, dopóki nie kliknie NIE
  [t2 + ASK_AT + 0.05, 'No właśnie! 😏'],
  [t2 + TWIST_AT, 'Zmiana kursu! 🔀', 'twist'],
  [t3 + 1.4, 'Lecimy… tylko dokąd? 👀'],
  [t3 + 4.6, 'Pod nami Dolomity – to już znamy 😉'],
  [t3 + 7.8, 'Podchodzimy do lądowania… 🛬'],
];

let dotsCache: number[] | null = null;
let bordersCache: { b: number[][]; c: number[][] } | null = null;

/** Podpisy krajów (Szwajcaria dopiero po zmianie kursu!) */
const COUNTRIES: [string, number, number, boolean?][] = [
  ['Polska', 52.9, 17.6], ['Niemcy', 51.0, 10.3], ['Czechy', 49.8, 15.4], ['Słowacja', 48.7, 19.6],
  ['Austria', 47.6, 14.2], ['Węgry', 47.1, 19.4], ['Włochy', 42.6, 12.8], ['Francja', 46.6, 2.4],
  ['Słowenia', 46.15, 14.9], ['Chorwacja', 45.1, 15.6], ['Bośnia', 44.2, 17.8], ['Serbia', 44.0, 20.9],
  ['Rumunia', 45.9, 24.9], ['Litwa', 55.3, 23.9], ['Białoruś', 53.6, 27.8], ['Ukraina', 49.2, 30.5],
  ['Dania', 56.0, 9.3], ['Holandia', 52.3, 5.6], ['Belgia', 50.6, 4.6], ['Hiszpania', 40.2, -3.6],
  ['W. Brytania', 52.8, -1.6], ['Sardynia', 40.0, 9.0],
  ['Szwajcaria', 46.75, 8.1, true],
];
let renderer: THREE.WebGLRenderer | null = null;

export async function runFlight(o: Opts): Promise<void> {
  if (!dotsCache || !bordersCache) {
    [dotsCache, bordersCache] = await Promise.all([
      fetch(`${o.base}/dots.json`).then((r) => r.json()),
      fetch(`${o.base}/borders.json`).then((r) => r.json()).catch(() => ({ b: [], c: [] })),
    ]);
  }
  const dots = dotsCache!;
  const borders = bordersCache!;

  renderer ??= new THREE.WebGLRenderer({ canvas: o.canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.002, 100);
  const resize = () => {
    const w = o.canvas.clientWidth, h = o.canvas.clientHeight;
    renderer!.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w / h < 0.7 ? 62 : 50;
    camera.updateProjectionMatrix();
  };
  resize();
  addEventListener('resize', resize);

  /* gwiazdy */
  {
    const n = 1500, p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3().randomDirection().multiplyScalar(20 + Math.random() * 20);
      p.set([v.x, v.y, v.z], i * 3);
    }
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p, 3));
    scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 0.08, transparent: true, opacity: 0.7 })));
  }

  const globe = new THREE.Group();
  scene.add(globe);
  globe.add(new THREE.Mesh(new THREE.SphereGeometry(R * 0.995, 128, 128), new THREE.MeshBasicMaterial({ color: 0x0e1640 })));
  // poświata atmosfery – wygaszana, gdy kamera schodzi nisko (inaczej ekran robi się biały)
  const atmoMat = new THREE.ShaderMaterial({
    transparent: true, side: THREE.BackSide, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uI: { value: 1 } },
    vertexShader: `varying vec3 vN; void main(){ vN = normalize(normalMatrix*normal); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform float uI; varying vec3 vN; void main(){ float i = clamp(pow(0.72 - dot(vN, vec3(0,0,1.)), 3.0), 0.0, 1.0); gl_FragColor = vec4(0.35,0.5,1.0,1.0)*i*1.6*uI; }`,
  });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(R * 1.12, 64, 64), atmoMat));

  /* ── kropki lądu: Włochy na zielono (podpucha), Szwajcaria na czerwono przy finale ── */
  const n = dots.length / 2;
  const colAttr = new THREE.BufferAttribute(new Float32Array(n * 3), 3);
  const wIt = new Float32Array(n), wCh = new Float32Array(n);
  let dotMat!: THREE.PointsMaterial;
  {
    const pos = new Float32Array(n * 3);
    const ch = ll(46.8, 8.2).normalize();
    const italy = [[45.6, 9.5], [45.4, 11.6], [44.5, 11.2], [43.5, 11.4], [42.4, 12.7], [41.6, 13.9], [41.0, 15.2], [40.5, 16.3],
      [39.3, 16.4], [38.5, 16.1], [37.7, 14.4], [37.8, 13.0], [37.3, 14.9], [40.3, 9.1], [39.4, 9.0], [40.8, 17.3], [44.9, 8.0]]
      .map(([a, b]) => ll(a, b).normalize());
    for (let i = 0; i < n; i++) {
      const v = ll(dots[i * 2], dots[i * 2 + 1], R * 1.001);
      pos.set([v.x, v.y, v.z], i * 3);
      const u = v.clone().normalize();
      wCh[i] = clamp01(1 - u.angleTo(ch) / 0.035);
      wIt[i] = clamp01(1.4 - Math.min(...italy.map((c) => u.angleTo(c))) / 0.016) * (1 - wCh[i]);
    }
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)).setAttribute('color', colAttr);
    const cv = document.createElement('canvas');
    cv.width = cv.height = 32;
    const c2d = cv.getContext('2d')!;
    c2d.fillStyle = '#fff'; c2d.beginPath(); c2d.arc(16, 16, 14, 0, Math.PI * 2); c2d.fill();
    dotMat = new THREE.PointsMaterial({ size: 0.01, vertexColors: true, transparent: true, opacity: 0.75, alphaMap: new THREE.CanvasTexture(cv), alphaTest: 0.3 });
    globe.add(new THREE.Points(g, dotMat));
  }
  /* granice państw i linie brzegowe – żeby było wiadomo, co jest czym */
  const mkLines = (polys: number[][], color: number, opacity: number, h: number) => {
    const pts: number[] = [];
    for (const poly of polys) {
      for (let i = 0; i + 3 < poly.length; i += 2) {
        const p1 = ll(poly[i], poly[i + 1], R * h), p2 = ll(poly[i + 2], poly[i + 3], R * h);
        pts.push(p1.x, p1.y, p1.z, p2.x, p2.y, p2.z);
      }
    }
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const m = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
    globe.add(m);
    return m;
  };
  mkLines(borders.c, 0xc7d2ff, 0.85, 1.0016);
  mkLines(borders.b, 0xe6ebff, 0.55, 1.0018);

  const cBase = new THREE.Color(0x7c8dd8), cIt = new THREE.Color(0x2fd27a), cCh = new THREE.Color(0xff4b3e), cTmp = new THREE.Color();
  let lastTint = -1;
  const tint = (it: number, chv: number) => {
    const key = Math.round(it * 40) * 100 + Math.round(chv * 40);
    if (key === lastTint) return;
    lastTint = key;
    const arr = colAttr.array as Float32Array;
    for (let i = 0; i < n; i++) {
      cTmp.copy(cBase).lerp(cIt, wIt[i] * it).lerp(cCh, wCh[i] * chv);
      arr[i * 3] = cTmp.r; arr[i * 3 + 1] = cTmp.g; arr[i * 3 + 2] = cTmp.b;
    }
    colAttr.needsUpdate = true;
  };
  tint(0, 0);
  const DOT_PX = 2.6;
  const fitDots = () => {
    const d = camera.position.length() - R;
    dotMat.size = (DOT_PX * Math.max(d, 0.02) * 1.1) / (o.canvas.clientHeight * 0.5) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  };

  /* ── trasy (w układzie globusa) ── */
  const a = ll(WAW.lat, WAW.lon), b = ll(ZRH.lat, ZRH.lon), fake = ll(FAKE.lat, FAKE.lon);
  const STOP_AT = 0.38; // część drogi do Palermo, gdzie samolot staje
  const gc = (t: number) => a.clone().normalize().lerp(fake.clone().normalize(), t).normalize();
  const lift = (v: THREE.Vector3, h: number) => v.clone().normalize().multiplyScalar(R * (1 + h));
  const ALT = 0.012;

  const leg1Pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 120; i++) {
    const t = i / 120;
    leg1Pts.push(lift(gc(t * STOP_AT), ALT * Math.min(1, t * 6)));
  }
  const leg1 = new THREE.CatmullRomCurve3(leg1Pts);
  const stopPos = gc(STOP_AT);
  const stopLL = [THREE.MathUtils.radToDeg(Math.asin(stopPos.y)), 0];
  void stopLL;
  const way2 = [stopPos, ll(46.3, 15.6), ll(46.15, 13.2), ll(46.5, 10.9), ll(47.1, 9.3), b].map((v) => v.clone().normalize());
  const surf2 = new THREE.CatmullRomCurve3(way2, false, 'centripetal');
  const leg2Pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 160; i++) {
    const t = i / 160;
    leg2Pts.push(lift(surf2.getPointAt(t), ALT * Math.min(1, (1 - t) * 5)));
  }
  const leg2 = new THREE.CatmullRomCurve3(leg2Pts);

  const RAD = 8, SEG = 220, perSeg = RAD * 6;
  const mkTube = (c: THREE.Curve<THREE.Vector3>, r: number, color: number, op = 1) => {
    const m = new THREE.Mesh(
      new THREE.TubeGeometry(c, SEG, r, RAD, false),
      new THREE.MeshBasicMaterial({ color, transparent: op < 1, opacity: op, blending: op < 1 ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: op >= 1 }),
    );
    m.geometry.setDrawRange(0, 0);
    globe.add(m);
    return m;
  };
  const trail1 = [mkTube(leg1, 0.0011, 0xff4b3e), mkTube(leg1, 0.0035, 0xff4b3e, 0.2)];
  const trail2 = [mkTube(leg2, 0.0011, 0xff4b3e), mkTube(leg2, 0.0035, 0xff4b3e, 0.2)];
  const draw = (tubes: THREE.Mesh[], u: number) => tubes.forEach((m) => m.geometry.setDrawRange(0, Math.floor(u * SEG) * perSeg));

  /* planowana trasa na Sycylię – przerywana zielona */
  const planPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 120; i++) planPts.push(lift(gc(i / 120), 0.004));
  const plan = new THREE.Line(new THREE.BufferGeometry().setFromPoints(planPts),
    new THREE.LineDashedMaterial({ color: 0x2fd27a, dashSize: 0.008, gapSize: 0.006, transparent: true, opacity: 0 }));
  plan.computeLineDistances();
  globe.add(plan);

  /* znaczniki */
  const mkRing = (p: THREE.Vector3, color: number) => {
    const g = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.006, 0.0085, 40), new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
    const dot = new THREE.Mesh(new THREE.CircleGeometry(0.0035, 24), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
    g.add(ring, dot);
    g.position.copy(lift(p, 0.002));
    g.lookAt(lift(p, 1));
    globe.add(g);
    return { g, ring };
  };
  const mA = mkRing(a, 0xffffff), mB = mkRing(b, 0xff4b3e), mF = mkRing(fake, 0x2fd27a);
  mB.g.visible = false;
  const shock = new THREE.Mesh(new THREE.RingGeometry(0.008, 0.011, 64), new THREE.MeshBasicMaterial({ color: 0xff4b3e, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
  shock.position.copy(mB.g.position); shock.quaternion.copy(mB.g.quaternion);
  globe.add(shock);

  /* ── samolot (nos w stronę +Z) ── */
  const plane = new THREE.Group();
  const finMats: THREE.MeshStandardMaterial[] = [];
  let swissCross!: THREE.Group;
  {
    const white = new THREE.MeshStandardMaterial({ color: 0xf4f6fb, roughness: 0.35, metalness: 0.15 });
    const grey = new THREE.MeshStandardMaterial({ color: 0x9aa3b8, roughness: 0.5 });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 1.0, 8, 20), white);
    body.rotation.x = Math.PI / 2;
    plane.add(body);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), new THREE.MeshStandardMaterial({ color: 0x1b2a4a }));
    nose.position.set(0, 0.06, 0.5); nose.scale.set(1.2, 0.5, 0.8); plane.add(nose); // okno kokpitu

    const wingShape = (span: number, root: number, tip: number, sweep: number) => {
      const s = new THREE.Shape();
      s.moveTo(0, root / 2);
      s.lineTo(span, root / 2 - sweep);
      s.lineTo(span, root / 2 - sweep - tip);
      s.lineTo(0, -root / 2);
      s.closePath();
      return s;
    };
    const wingGeo = new THREE.ExtrudeGeometry(wingShape(0.62, 0.36, 0.1, 0.3), { depth: 0.025, bevelEnabled: false });
    for (const side of [1, -1]) {
      const w = new THREE.Mesh(wingGeo, white);
      w.rotation.x = Math.PI / 2;
      w.scale.x = side;
      w.position.set(0, -0.02, 0.04);
      plane.add(w);
      const eng = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.2, 14), grey);
      eng.rotation.x = Math.PI / 2;
      eng.position.set(0.25 * side, -0.08, 0.1);
      plane.add(eng);
      const tw = new THREE.Mesh(new THREE.ExtrudeGeometry(wingShape(0.24, 0.16, 0.06, 0.12), { depth: 0.02, bevelEnabled: false }), white);
      tw.rotation.x = Math.PI / 2;
      tw.scale.x = side;
      tw.position.set(0, 0.02, -0.5);
      plane.add(tw);
    }
    // statecznik pionowy w barwach Włoch (podpucha) – przy zmianie kursu robi się szwajcarski
    const fin = new THREE.Group();
    const finShape = new THREE.Shape();
    finShape.moveTo(0, 0); finShape.lineTo(-0.3, 0); finShape.lineTo(-0.36, 0.34); finShape.lineTo(-0.22, 0.34); finShape.closePath();
    const stripes = [0x009246, 0xf1f2f1, 0xce2b37];
    stripes.forEach((c, i) => {
      const m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.4, side: THREE.DoubleSide });
      finMats.push(m);
      const piece = new THREE.Mesh(new THREE.ExtrudeGeometry(finShape, { depth: 0.008, bevelEnabled: false }), m);
      piece.position.x = -0.012 + i * 0.008;
      fin.add(piece);
    });
    fin.rotation.y = -Math.PI / 2;
    fin.position.set(0, 0.07, -0.33);
    plane.add(fin);
    swissCross = new THREE.Group();
    const cw = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.1, 0.034), cw);
    const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.034, 0.1), cw);
    swissCross.add(c1, c2);
    swissCross.position.set(0, 0.27, -0.6);
    swissCross.visible = false;
    plane.add(swissCross);
    plane.scale.setScalar(0.016);
  }
  globe.add(plane);
  plane.visible = false;
  scene.add(new THREE.AmbientLight(0xffffff, 1.3));
  const sun = new THREE.DirectionalLight(0xffffff, 2.4);
  sun.position.set(3, 5, 4);
  scene.add(sun);

  /* etykiety HTML */
  o.labels.innerHTML =
    COUNTRIES.map(([name]) => `<div class="cty">${name}</div>`).join('') +
    `<div class="lbl">Warszawa</div><div class="lbl it">${FAKE.city} 🇮🇹</div><div class="lbl dest">???</div>`;
  const all = Array.from(o.labels.children) as HTMLElement[];
  const ctyEls = all.slice(0, COUNTRIES.length);
  const ctyPos = COUNTRIES.map(([, la, lo]) => ll(la, lo, R * 1.002));
  const [lA, lF, lB] = all.slice(COUNTRIES.length);
  for (const l of [lA, lF, lB]) l.dataset.o = '0';
  ctyEls.forEach((el, i) => (el.dataset.o = COUNTRIES[i][3] ? '0' : '1'));
  const swissLbl = ctyEls[COUNTRIES.findIndex((c) => c[3])];
  const place = (el: HTMLElement, p: THREE.Vector3) => {
    const w = globe.localToWorld(p.clone());
    const facing = w.clone().normalize().dot(camera.position.clone().sub(w).normalize()) > 0.05;
    const s = w.project(camera);
    const off = el.classList.contains('cty') ? '-50%' : '-150%';
    el.style.transform = `translate(${(s.x * 0.5 + 0.5) * o.canvas.clientWidth}px, ${(-s.y * 0.5 + 0.5) * o.canvas.clientHeight}px) translate(-50%, ${off})`;
    el.style.opacity = facing && s.z < 1 ? el.dataset.o! : '0';
  };

  /* orientacja: Europa z przodu, północ do góry */
  const center = ll(49, 15).normalize();
  const north = new THREE.Vector3(0, 1, 0).addScaledVector(center, -center.y).normalize();
  const east = new THREE.Vector3().crossVectors(north, center).normalize();
  const look = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(east, north, center)).invert();
  const spinStart = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -2.4).multiply(look);
  globe.quaternion.copy(spinStart);

  /* kamera */
  const camPos = new THREE.Vector3(0, 0.6, 5.2), camTgt = new THREE.Vector3(), camUp = new THREE.Vector3(0, 1, 0);
  const W = (v: THREE.Vector3) => globe.localToWorld(v.clone());
  const overhead = (p: THREE.Vector3, alt: number) => ({
    pos: p.clone().normalize().multiplyScalar(R + alt).add(new THREE.Vector3(0, -alt * 0.45, 0)),
    tgt: p.clone(),
    up: new THREE.Vector3(0, 1, 0),
  });

  const pose = (curve: THREE.CatmullRomCurve3, u: number) => {
    const p = curve.getPointAt(Math.min(u, 0.999));
    const q = curve.getPointAt(Math.min(u + 0.004, 1));
    const wp = W(p), wq = W(q);
    const dir = wq.clone().sub(wp).normalize();
    return { p, wp, wq, dir };
  };
  const setPlane = (wp: THREE.Vector3, wq: THREE.Vector3, bank: number) => {
    // samolot jest dzieckiem globusa: lookAt przyjmuje świat → wektor „up” też w świecie
    plane.position.copy(globe.worldToLocal(wp.clone()));
    plane.up.copy(wp.clone().normalize());
    plane.lookAt(wq);
    plane.rotateZ(bank);
  };

  let capIdx = 0, twisted = false, revealed = false;
  let lastU2 = 0;

  return new Promise((resolve) => {
    let last = -1, t = 0, paused = false, asked = false;
    const frame = (now: number) => {
      if (last < 0) last = now;
      if (!paused) t += Math.min(0.1, (now - last) / 1000);
      last = now;
      if (!asked && t >= t2 + ASK_AT) {
        asked = true;
        paused = true;
        t = t2 + ASK_AT;
        o.ask().then(() => { paused = false; });
      }
      if (!o.canvas.closest('.screen')?.classList.contains('active')) { removeEventListener('resize', resize); resolve(); return; }

      while (capIdx < CAPTIONS.length && t >= CAPTIONS[capIdx][0]) {
        const [, html, kind] = CAPTIONS[capIdx++];
        o.caption(html, kind);
      }

      let want: { pos: THREE.Vector3; tgt: THREE.Vector3; up: THREE.Vector3 };
      let follow = 0.06;

      if (t < t1) {
        /* 1) intro – kręcenie globusem i najazd do Warszawy */
        const k = easeInOut(clamp01(t / T.intro));
        globe.quaternion.slerpQuaternions(spinStart, look, k);
        const { wp, dir } = pose(leg1, 0);
        const c = overhead(wp.clone().addScaledVector(dir, 0.05), 0.22);
        const far = { pos: new THREE.Vector3(0, 0.4, 4.6), tgt: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0) };
        const kk = easeInOut(clamp01((t - 1) / (T.intro - 1)));
        want = { pos: far.pos.clone().lerp(c.pos, kk), tgt: far.tgt.clone().lerp(c.tgt, kk), up: far.up.clone().lerp(c.up, kk) };
        follow = 1;
        plan.material.opacity = 0.85 * clamp01((t - 2) / 2);
        tint(clamp01((t - 1.5) / 2.5), 0);
        lA.dataset.o = lF.dataset.o = t > 2 ? '1' : '0';
        plane.visible = t > 3;
        setPlane(wp, W(leg1.getPointAt(0.01)), 0);
        o.onProgress(0);
      } else if (t < t2) {
        /* 2) lot „do Palermo” – kamera za samolotem */
        globe.quaternion.copy(look);
        const u = takeoff(clamp01((t - t1) / T.leg1));
        const { wp, wq, dir } = pose(leg1, u);
        plane.visible = true;
        setPlane(wp, wq, Math.sin(t * 0.9) * 0.08);
        draw(trail1, u);
        want = overhead(wp.clone().addScaledVector(dir, 0.05), 0.22);
        follow = 0.08;
        o.onProgress(u * STOP_AT * 0.75);
      } else if (t < t3) {
        /* 3) STOP – samolot zamiera, kamera odjeżdża w górę */
        const s = t - t2;
        const { wp, wq } = pose(leg1, 1);
        // „zawis” z lekkim drżeniem
        setPlane(wp, wq, Math.sin(s * 30) * 0.06 * Math.max(0, 1 - s) + Math.sin(now / 600) * 0.05);
        draw(trail1, 1);
        const lift2 = easeInOut(clamp01((s - 0.8) / 2.4));
        const { dir } = pose(leg1, 0.999);
        const c = overhead(wp.clone().addScaledVector(dir, 0.05), 0.22);
        const ov = overhead(W(lift(stopPos.clone().lerp(b.clone().normalize(), 0.35).normalize(), 0)), 0.42);
        want = { pos: c.pos.clone().lerp(ov.pos, lift2), tgt: c.tgt.clone().lerp(ov.tgt, lift2), up: c.up.clone().lerp(ov.up, lift2) };
        follow = 0.1;
        if (s < 0.6) camPos.add(new THREE.Vector3().randomDirection().multiplyScalar(0.004 * (1 - s / 0.6))); // wstrząs
        if (!twisted && s >= TWIST_AT) {
          twisted = true;
          lF.innerHTML = `${FAKE.city} ❌`;
          // nic nie zdradzamy – cel zostaje tajny aż do lądowania
          o.onTwist();
        }
        if (twisted) {
          const q = clamp01((s - TWIST_AT) / 1.6);
          plan.material.opacity = 0.85 * (1 - q);
          tint(1 - q, 0);
          lF.dataset.o = String(1 - 0.6 * q);
        }
      } else if (t < t4) {
        /* 4) prawdziwy kurs – widok z góry, zawrotka nad Alpami */
        const u = easeInOut(clamp01((t - t3) / T.leg2));
        lastU2 = u;
        const { wp, wq } = pose(leg2, u);
        const turn = pose(leg2, Math.min(u + 0.03, 1)).dir.clone().sub(pose(leg2, u).dir);
        setPlane(wp, wq, THREE.MathUtils.clamp(-turn.length() * 40, -0.5, 0.5));
        draw(trail2, u);
        const alt = 0.42 - 0.12 * Math.sin(Math.PI * u);
        want = overhead(W(leg2.getPointAt(Math.min(u + 0.06, 1))), alt);
        follow = 0.05;
        o.onProgress(STOP_AT * 0.75 + u * (1 - STOP_AT * 0.75));
      } else {
        /* 5) lądowanie i odsłonięcie */
        const e = clamp01((t - t4) / T.land);
        plane.visible = e < 0.5;
        draw(trail2, 1);
        if (!revealed) {
          // JEB – dopiero przy lądowaniu wszystko wychodzi na jaw
          revealed = true;
          lB.innerHTML = 'Zurych 🇨🇭';
          lB.dataset.o = '1';
          swissLbl.dataset.o = '1';
          swissLbl.classList.add('ch');
          mB.g.visible = true;
          finMats.forEach((m) => m.color.set(0xe1251b));
          swissCross.visible = true;
        }
        tint(0, easeOut(e));
        shock.scale.setScalar(1 + e * 10);
        shock.material.opacity = (1 - e) * 0.9;
        want = overhead(W(b), 0.32 - 0.1 * easeOut(e));
        follow = 0.05;
        o.onProgress(1);
      }
      void lastU2;

      camPos.lerp(want.pos, follow);
      camTgt.lerp(want.tgt, follow);
      camUp.lerp(want.up, follow).normalize();
      camera.position.copy(camPos);
      camera.up.copy(camUp);
      camera.lookAt(camTgt);

      const pulse = 1 + 0.35 * Math.sin(now / 250);
      mA.ring.scale.setScalar(pulse);
      mF.ring.scale.setScalar(twisted ? 0.7 : pulse);
      mB.ring.scale.setScalar(revealed ? 1.6 + 0.5 * Math.sin(now / 160) : pulse);

      atmoMat.uniforms.uI.value = clamp01((camera.position.length() - 1.18) / 0.5);
      fitDots();
      ctyEls.forEach((el, i) => place(el, ctyPos[i]));
      place(lA, a); place(lF, fake); place(lB, b);
      renderer!.render(scene, camera);

      if (t >= t5) {
        o.onReveal();
        removeEventListener('resize', resize);
        resolve();
        return;
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
}
