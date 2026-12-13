import * as THREE from 'three';
import { FAKE } from '../data/trip';

interface Opts {
  canvas: HTMLCanvasElement;
  labels: HTMLElement;
  base: string;
  onProgress: (p: number, text?: string) => void;
  onTwist: () => void;
  onReveal: () => void;
}

const WAW = { lat: 52.1657, lon: 20.9671 };
const ZRH = { lat: 47.4581, lon: 8.5555 };
const R = 1;

function ll(lat: number, lon: number, r = R) {
  const phi = THREE.MathUtils.degToRad(90 - lat);
  const th = THREE.MathUtils.degToRad(lon + 180);
  return new THREE.Vector3(-r * Math.sin(phi) * Math.cos(th), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(th));
}
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

let dotsCache: number[] | null = null;
let ctx: { renderer: THREE.WebGLRenderer } | null = null;

export async function runFlight(o: Opts): Promise<void> {
  if (!dotsCache) dotsCache = await fetch(`${o.base}/dots.json`).then((r) => r.json());
  const dots = dotsCache!;

  const renderer = ctx?.renderer ?? new THREE.WebGLRenderer({ canvas: o.canvas, antialias: true, alpha: true });
  ctx = { renderer };
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1, 0.01, 100);
  const resize = () => {
    const w = o.canvas.clientWidth, h = o.canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // na wąskim telefonie poszerzamy kadr
    camera.fov = w / h < 0.7 ? 58 : 45;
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

  /* kula */
  globe.add(new THREE.Mesh(new THREE.SphereGeometry(R * 0.995, 96, 96), new THREE.MeshBasicMaterial({ color: 0x0e1640 })));

  /* atmosfera (fresnel) */
  const atmo = new THREE.Mesh(
    new THREE.SphereGeometry(R * 1.12, 64, 64),
    new THREE.ShaderMaterial({
      transparent: true, side: THREE.BackSide, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `varying vec3 vN; void main(){ vN = normalize(normalMatrix*normal); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec3 vN; void main(){ float i = pow(0.72 - dot(vN, vec3(0,0,1.)), 3.0); gl_FragColor = vec4(0.35,0.5,1.0,1.0)*i*1.6; }`,
    }),
  );
  scene.add(atmo);

  /* kropki lądu – Włochy na zielono (podpucha), Szwajcaria zapala się na czerwono przy finale */
  let dotMat!: THREE.PointsMaterial;
  const DOT_PX = 2.6; // stały rozmiar kropki w px CSS
  const fitDots = () => {
    const d = camera.position.distanceTo(camTarget) || 1;
    dotMat.size = (DOT_PX * d) / (o.canvas.clientHeight * 0.5) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  };
  const n = dots.length / 2;
  const colAttr = new THREE.BufferAttribute(new Float32Array(n * 3), 3);
  const wIt = new Float32Array(n), wCh = new Float32Array(n);
  {
    const pos = new Float32Array(n * 3);
    const ch = ll(46.8, 8.2).normalize();
    const italy = [[45.6, 9.5], [45.4, 11.6], [44.5, 11.2], [43.5, 11.4], [42.4, 12.7], [41.6, 13.9], [41.0, 15.2], [40.5, 16.3],
      [39.3, 16.4], [38.5, 16.1], [37.7, 14.4], [37.8, 13.0], [37.3, 14.9], [40.3, 9.1], [39.4, 9.0], [40.8, 17.3], [44.9, 8.0]]
      .map(([a, o2]) => ll(a, o2).normalize());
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
    dotMat = new THREE.PointsMaterial({ size: 0.01, vertexColors: true, transparent: true, opacity: 0.95, alphaMap: new THREE.CanvasTexture(cv), alphaTest: 0.3 });
    globe.add(new THREE.Points(g, dotMat));
  }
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

  /* trasa: WAW → niby na Sycylię… i zawrotka nad Alpami do ZRH */
  const a = ll(WAW.lat, WAW.lon), b = ll(ZRH.lat, ZRH.lon), fake = ll(FAKE.lat, FAKE.lon);
  const way = [[WAW.lat, WAW.lon], [50.6, 19.0], [49.0, 16.9], [47.5, 14.9], [46.3, 13.2], [45.6, 11.9], [45.7, 10.6], [46.4, 9.5], [47.0, 8.9], [ZRH.lat, ZRH.lon]]
    .map(([la, lo]) => ll(la, lo));
  const surf = new THREE.CatmullRomCurve3(way, false, 'centripetal');
  const pts: THREE.Vector3[] = [];
  const N = 240;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    pts.push(surf.getPointAt(t).normalize().multiplyScalar(R * (1 + 0.03 * Math.sin(Math.PI * t))));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  // moment zawrotki = punkt trasy najbliższy (45.6, 11.9)
  const turnPt = ll(45.6, 11.9).normalize();
  let U_TURN = 0.5, best = 9;
  for (let i = 0; i <= 200; i++) {
    const d = curve.getPointAt(i / 200).normalize().angleTo(turnPt);
    if (d < best) { best = d; U_TURN = i / 200; }
  }

  /* „planowana” trasa na Sycylię – przerywana */
  const planPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 80; i++) {
    const t = i / 80;
    planPts.push(a.clone().normalize().lerp(fake.clone().normalize(), t).normalize().multiplyScalar(R * (1.004 + 0.02 * Math.sin(Math.PI * t))));
  }
  const plan = new THREE.Line(new THREE.BufferGeometry().setFromPoints(planPts),
    new THREE.LineDashedMaterial({ color: 0x2fd27a, dashSize: 0.012, gapSize: 0.01, transparent: true, opacity: 0 }));
  plan.computeLineDistances();
  globe.add(plan);
  const RAD = 8, SEG = 200;
  const tubeGeo = new THREE.TubeGeometry(curve, SEG, 0.0026, RAD, false);
  const tube = new THREE.Mesh(tubeGeo, new THREE.MeshBasicMaterial({ color: 0xff4b3e }));
  tubeGeo.setDrawRange(0, 0);
  globe.add(tube);
  const glow = new THREE.Mesh(
    new THREE.TubeGeometry(curve, SEG, 0.008, RAD, false),
    new THREE.MeshBasicMaterial({ color: 0xff4b3e, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  glow.geometry.setDrawRange(0, 0);
  globe.add(glow);
  const perSeg = RAD * 6;

  /* znaczniki miast */
  const mkRing = (p: THREE.Vector3, color: number) => {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.008, 0.012, 40), new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
    m.position.copy(p.clone().multiplyScalar(1.002));
    m.lookAt(p.clone().multiplyScalar(2));
    globe.add(m);
    const dot = new THREE.Mesh(new THREE.CircleGeometry(0.005, 24), new THREE.MeshBasicMaterial({ color }));
    dot.position.copy(m.position); dot.quaternion.copy(m.quaternion);
    globe.add(dot);
    return m;
  };
  const ringA = mkRing(a, 0xffffff);
  const ringB = mkRing(b, 0xff4b3e);
  const ringF = mkRing(fake, 0x2fd27a);
  const zrhMarks = globe.children.slice(-4, -2); // ring + kropka ZRH
  zrhMarks.forEach((m) => (m.visible = false));
  const shock = new THREE.Mesh(new THREE.RingGeometry(0.01, 0.014, 64), new THREE.MeshBasicMaterial({ color: 0xff4b3e, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
  shock.position.copy(ringB.position); shock.quaternion.copy(ringB.quaternion);
  globe.add(shock);

  /* samolot */
  const plane = new THREE.Group();
  {
    const white = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, metalness: 0.1 });
    const red = new THREE.MeshStandardMaterial({ color: 0xe1251b, roughness: 0.4 });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.9, 6, 16), white);
    body.rotation.x = Math.PI / 2;
    plane.add(body);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.03, 0.26), white);
    wing.position.z = 0.02; plane.add(wing);
    const tailW = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.025, 0.14), white);
    tailW.position.z = -0.48; plane.add(tailW);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.28, 0.2), red);
    fin.position.set(0, 0.15, -0.5); plane.add(fin);
    const cross = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.1, 0.03), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    cross.position.set(0, 0.17, -0.5); plane.add(cross);
    const cross2 = cross.clone(); cross2.scale.set(1, 0.3, 3.3); plane.add(cross2);
    for (const s of [-1, 1]) {
      const eng = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.18, 12), red);
      eng.rotation.x = Math.PI / 2; eng.position.set(0.28 * s, -0.06, 0.08); plane.add(eng);
    }
    plane.scale.setScalar(0.03);
  }
  globe.add(plane);
  plane.visible = false;
  scene.add(new THREE.AmbientLight(0xffffff, 1.2));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.position.set(3, 5, 4);
  scene.add(sun);

  /* etykiety HTML */
  o.labels.innerHTML = `<div class="lbl">Warszawa</div><div class="lbl dest">???</div><div class="lbl it">${FAKE.city} 🇮🇹</div>`;
  const [lA, lB, lF] = Array.from(o.labels.children) as HTMLElement[];
  const place = (el: HTMLElement, p: THREE.Vector3) => {
    const w = globe.localToWorld(p.clone());
    const facing = w.clone().normalize().dot(camera.position.clone().sub(w).normalize()) > 0.1;
    const s = w.project(camera);
    el.style.transform = `translate(${(s.x * 0.5 + 0.5) * o.canvas.clientWidth}px, ${(-s.y * 0.5 + 0.5) * o.canvas.clientHeight}px) translate(-50%, -150%)`;
    el.style.opacity = facing && s.z < 1 ? el.dataset.o ?? '1' : '0';
  };
  lA.dataset.o = '0'; lB.dataset.o = '0'; lF.dataset.o = '0';

  /* oś czasu (sekundy) */
  const T_INTRO = 3.2, T_FLY = 11, T_END = 3.0;
  const TOTAL = T_INTRO + T_FLY + T_END;

  // obrót globusa tak, by Europa była „z przodu”
  const center = ll(50, 14).normalize();
  const north = new THREE.Vector3(0, 1, 0).addScaledVector(center, -center.y).normalize();
  const east = new THREE.Vector3().crossVectors(north, center).normalize();
  const look = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(east, north, center)).invert();
  const spinStart = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -2.6).multiply(look);
  globe.quaternion.copy(spinStart);

  const camFar = new THREE.Vector3(0, 0.6, 5.2);
  const camEurope = new THREE.Vector3(0, -0.35, 2.0);
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), up = new THREE.Vector3();
  const camPos = camFar.clone();
  const camTarget = new THREE.Vector3();
  camera.position.copy(camFar);

  const texts: [number, string][] = [
    [-1, 'Przygotowanie do startu…'],
    [0, `Start z Warszawy ✈️ Kierunek: ${FAKE.city} 🍋`],
    [U_TURN * 0.35, 'Mamma mia, już czuć cannoli… 🤌'],
    [U_TURN * 0.7, 'Pod nami Dolomity – to już znamy. Lecimy dalej na południe! 🌋'],
    [U_TURN * 0.93, 'Hmm… chwila… 🤔'],
    [U_TURN + 0.03, 'Zmiana kursu! 🔀'],
    [U_TURN + (1 - U_TURN) * 0.6, 'Podchodzimy do lądowania…'],
    [1.01, 'Żartowałem! 😜'],
  ];
  let lastText = '';
  let revealed = false, twisted = false, tw0 = 0;

  return new Promise((resolve) => {
    const t0 = performance.now();
    const frame = (now: number) => {
      const t = Math.max(0, (now - t0) / 1000);
      const k = clamp01(t / T_INTRO);

      // 1) intro: kręcenie globusem i najazd na Europę
      globe.quaternion.slerpQuaternions(spinStart, look, ease(k));
      if (t < T_INTRO) {
        camPos.lerpVectors(camFar, camEurope, ease(k));
        camTarget.set(0, 0, 0).lerp(new THREE.Vector3(0, 0, 0.95), ease(k));
      }
      if (!twisted) {
        lA.dataset.o = k > 0.7 ? '1' : '0';
        lF.dataset.o = k > 0.7 ? '1' : '0';
        (plan.material as THREE.LineDashedMaterial).opacity = 0.8 * ease(k);
        tint(ease(k), 0);
      }

      // 2) lot
      const f = clamp01((t - T_INTRO) / T_FLY);
      const fe = ease(f);
      if (t >= T_INTRO) {
        plane.visible = f < 1;
        const p = curve.getPointAt(Math.min(fe, 0.999));
        const n = curve.getPointAt(Math.min(fe + 0.002, 1));
        plane.position.copy(p);
        up.copy(p).normalize();
        plane.up.copy(up);
        plane.lookAt(n);
        plane.rotateZ(Math.sin(f * Math.PI * 2) * 0.15);
        const segs = Math.floor(fe * SEG);
        tubeGeo.setDrawRange(0, segs * perSeg);
        glow.geometry.setDrawRange(0, segs * perSeg);

        // kamera za samolotem, z góry
        const wp = globe.localToWorld(p.clone());
        const dir = globe.localToWorld(n.clone()).sub(wp).normalize();
        const zoomIn = Math.sin(Math.PI * fe);
        const atTurn = Math.exp(-(((fe - U_TURN) / 0.12) ** 2)); // oddal przy zawrotce
        tmp.copy(wp).normalize().multiplyScalar(1 + 0.6 - 0.2 * zoomIn + 0.28 * atTurn);
        tmp.addScaledVector(dir, -0.05).add(new THREE.Vector3(0, -0.32, 0));
        tmp2.copy(camPos).lerp(tmp, 0.05);
        if (f > 0) camPos.copy(tmp2);
        camTarget.lerp(wp, 0.08);
        o.onProgress(fe);
        if (!twisted && fe > U_TURN) {
          twisted = true;
          tw0 = t;
          zrhMarks.forEach((m) => (m.visible = true));
          lB.dataset.o = '1';
          lF.textContent = `${FAKE.city} ❌`;
          o.onTwist();
        }
        if (twisted) {
          const q = clamp01((t - tw0) / 1.5);
          (plan.material as THREE.LineDashedMaterial).opacity = 0.8 * (1 - q);
          lF.dataset.o = String(1 - 0.6 * q);
          tint(1 - q, 0);
        }
      }

      // 3) przylot
      const e = clamp01((t - T_INTRO - T_FLY) / T_END);
      if (t >= T_INTRO + T_FLY) {
        if (!revealed) {
          revealed = true;
          lB.textContent = 'Zurych 🇨🇭';
          o.onReveal();
        }
        const wb = globe.localToWorld(b.clone());
        tmp.copy(wb).normalize().multiplyScalar(1.5).add(new THREE.Vector3(0, -0.3, 0));
        camPos.lerp(tmp, 0.04);
        camTarget.lerp(wb, 0.06);
        tint(0, ease(e));
        const s = 1 + e * 9;
        shock.scale.setScalar(s);
        (shock.material as THREE.MeshBasicMaterial).opacity = (1 - e) * 0.9;
        lA.dataset.o = '0.6';
      }

      // pulsowanie znaczników
      const pulse = 1 + 0.35 * Math.sin(now / 250);
      ringA.scale.setScalar(pulse);
      ringF.scale.setScalar(twisted ? 0.7 : pulse);
      ringB.scale.setScalar(revealed ? 1.6 + 0.5 * Math.sin(now / 180) : pulse);

      const prog = t < T_INTRO ? -1 : t >= T_INTRO + T_FLY ? 1.01 : fe;
      const tx = texts.filter(([at]) => prog >= at).pop()![1];
      if (tx !== lastText) { lastText = tx; o.onProgress(fe, tx); }

      camera.position.copy(camPos);
      camera.lookAt(camTarget);
      fitDots();
      place(lA, a); place(lB, b); place(lF, fake);
      renderer.render(scene, camera);

      if (t < TOTAL) requestAnimationFrame(frame);
      else {
        // zostaw scenę żywą (pulsowanie) aż do zmiany ekranu
        const idle = (n2: number) => {
          if (!o.canvas.closest('.screen')?.classList.contains('active')) { removeEventListener('resize', resize); return; }
          ringB.scale.setScalar(1.6 + 0.5 * Math.sin(n2 / 180));
          globe.rotateOnAxis(b.clone().normalize(), 0.0008);
          camera.lookAt(camTarget);
          place(lA, a); place(lB, b); place(lF, fake);
          renderer.render(scene, camera);
          requestAnimationFrame(idle);
        };
        requestAnimationFrame(idle);
        resolve();
      }
    };
    requestAnimationFrame(frame);
  });
}
