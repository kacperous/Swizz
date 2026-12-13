import * as THREE from 'three';

interface Opts {
  canvas: HTMLCanvasElement;
  labels: HTMLElement;
  base: string;
  onProgress: (p: number, text?: string) => void;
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

  /* kropki lądu */
  let dotMat!: THREE.PointsMaterial;
  const DOT_PX = 2.6; // stały rozmiar kropki w px CSS
  const fitDots = () => {
    const d = camera.position.distanceTo(camTarget) || 1;
    dotMat.size = (DOT_PX * d) / (o.canvas.clientHeight * 0.5) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  };
  {
    const n = dots.length / 2, pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
    const ch = ll(46.8, 8.2).normalize(); // Szwajcaria
    const c1 = new THREE.Color(0x7c8dd8), c2 = new THREE.Color(0xff4b3e), c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const v = ll(dots[i * 2], dots[i * 2 + 1], R * 1.001);
      pos.set([v.x, v.y, v.z], i * 3);
      const d = v.clone().normalize().angleTo(ch);
      c.copy(c1).lerp(c2, clamp01(1 - d / 0.035));
      col.set([c.r, c.g, c.b], i * 3);
    }
    const g = new THREE.BufferGeometry()
      .setAttribute('position', new THREE.BufferAttribute(pos, 3))
      .setAttribute('color', new THREE.BufferAttribute(col, 3));
    const cv = document.createElement('canvas');
    cv.width = cv.height = 32;
    const c2d = cv.getContext('2d')!;
    c2d.fillStyle = '#fff'; c2d.beginPath(); c2d.arc(16, 16, 14, 0, Math.PI * 2); c2d.fill();
    dotMat = new THREE.PointsMaterial({ size: 0.01, vertexColors: true, transparent: true, opacity: 0.95, alphaMap: new THREE.CanvasTexture(cv), alphaTest: 0.3 });
    globe.add(new THREE.Points(g, dotMat));
  }

  /* trasa */
  const a = ll(WAW.lat, WAW.lon), b = ll(ZRH.lat, ZRH.lon);
  const pts: THREE.Vector3[] = [];
  const N = 120;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const v = new THREE.Vector3().copy(a).normalize().lerp(b.clone().normalize(), t).normalize();
    pts.push(v.multiplyScalar(R * (1 + 0.035 * Math.sin(Math.PI * t))));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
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
  o.labels.innerHTML = '<div class="lbl">Warszawa</div><div class="lbl dest">???</div>';
  const [lA, lB] = Array.from(o.labels.children) as HTMLElement[];
  const place = (el: HTMLElement, p: THREE.Vector3) => {
    const w = globe.localToWorld(p.clone());
    const facing = w.clone().normalize().dot(camera.position.clone().sub(w).normalize()) > 0.1;
    const s = w.project(camera);
    el.style.transform = `translate(${(s.x * 0.5 + 0.5) * o.canvas.clientWidth}px, ${(-s.y * 0.5 + 0.5) * o.canvas.clientHeight}px) translate(-50%, -150%)`;
    el.style.opacity = facing && s.z < 1 ? el.dataset.o ?? '1' : '0';
  };
  lA.dataset.o = '0'; lB.dataset.o = '0';

  /* oś czasu (sekundy) */
  const T_INTRO = 3.2, T_FLY = 7.5, T_END = 3.0;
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
    [0, 'Przygotowanie do startu…'],
    [T_INTRO, 'Start z Warszawy ✈️'],
    [T_INTRO + T_FLY * 0.35, 'Lecimy nad Czechami…'],
    [T_INTRO + T_FLY * 0.6, 'Na horyzoncie Alpy 🏔️'],
    [T_INTRO + T_FLY * 0.85, 'Podchodzimy do lądowania…'],
    [T_INTRO + T_FLY, 'Witamy w Zurychu! 🇨🇭'],
  ];
  let lastText = '';
  let revealed = false;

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
      lA.dataset.o = k > 0.7 ? '1' : '0';
      lB.dataset.o = k > 0.7 ? '1' : '0';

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
        const zoomIn = Math.sin(Math.PI * f); // najbliżej w połowie lotu
        tmp.copy(wp).normalize().multiplyScalar(1 + 0.62 - 0.2 * zoomIn);
        tmp.addScaledVector(dir, -0.05).add(new THREE.Vector3(0, -0.32, 0));
        tmp2.copy(camPos).lerp(tmp, 0.05);
        if (f > 0) camPos.copy(tmp2);
        camTarget.lerp(wp, 0.08);
        o.onProgress(fe);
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
        const s = 1 + e * 9;
        shock.scale.setScalar(s);
        (shock.material as THREE.MeshBasicMaterial).opacity = (1 - e) * 0.9;
        lA.dataset.o = '0.6';
      }

      // pulsowanie znaczników
      const pulse = 1 + 0.35 * Math.sin(now / 250);
      ringA.scale.setScalar(pulse);
      ringB.scale.setScalar(revealed ? 1.6 + 0.5 * Math.sin(now / 180) : pulse);

      const tx = texts.filter(([at]) => t >= at).pop()![1];
      if (tx !== lastText) { lastText = tx; o.onProgress(fe, tx); }

      camera.position.copy(camPos);
      camera.lookAt(camTarget);
      fitDots();
      place(lA, a); place(lB, b);
      renderer.render(scene, camera);

      if (t < TOTAL) requestAnimationFrame(frame);
      else {
        // zostaw scenę żywą (pulsowanie) aż do zmiany ekranu
        const idle = (n2: number) => {
          if (!o.canvas.closest('.screen')?.classList.contains('active')) { removeEventListener('resize', resize); return; }
          ringB.scale.setScalar(1.6 + 0.5 * Math.sin(n2 / 180));
          globe.rotateOnAxis(b.clone().normalize(), 0.0008);
          camera.lookAt(camTarget);
          place(lA, a); place(lB, b);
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
