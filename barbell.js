// Sztanga 3D. Każdy z 7 dni tygodnia ma swoje stałe miejsce na gryfie.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js';

const COLLAR = 1.42, PITCH = 0.3, HALF = 0.135, SLOTS = 7;
const slotX = i => COLLAR + 0.12 + PITCH * (i + 0.5);
const INK = '#15110f';
const FONT = s => `800 ${s}px Archivo, "Arial Black", sans-serif`;

const outCubic = t => 1 - (1 - t) ** 3;
const inQuad = t => t * t;

function environment(renderer) {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.BoxGeometry(20, 20, 20),
    new THREE.MeshBasicMaterial({ color: '#7a2a14', side: THREE.BackSide })));
  const lamp = (w, h, x, y, z, power) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    m.material.color.setScalar(power);
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  lamp(12, 4, 0, 9, 2, 9);
  lamp(3, 9, 9, 2, 5, 7);
  lamp(3, 9, -9, 1, 4, 4);
  const gen = new THREE.PMREMGenerator(renderer);
  const tex = gen.fromScene(s, 0.03).texture;
  gen.dispose();
  return tex;
}

function plateBody() {
  const r = HALF * 0.7, h = HALF;
  const side = [[.1, r], [.77, r], [.8, r], [.855, h], [.87, h], [.95, h], [.968, h], [1, h - .03], [1, h - .045]];
  const pts = [...side.map(([x, y]) => [x, -y]), ...side.reverse()].map(([x, y]) => new THREE.Vector2(x, y));
  const g = new THREE.LatheGeometry(pts, 96);
  g.rotateZ(-Math.PI / 2);
  return g;
}

function arc(ctx, text, radius, bottom) {
  const w = [...text].map(c => ctx.measureText(c).width + 6);
  let a = -w.reduce((x, y) => x + y, 0) / radius / 2;
  [...text].forEach((c, i) => {
    const half = w[i] / radius / 2;
    a += half;
    ctx.save();
    ctx.rotate(bottom ? -a : a);
    ctx.fillText(c, 0, bottom ? radius : -radius);
    ctx.restore();
    a += half;
  });
}

export async function createBarbell(canvas, { onPick, onHit, still }) {
  try { await Promise.race([document.fonts.load(FONT(80), 'ŚRODA'), new Promise(r => setTimeout(r, 2500))]); } catch { /* zastępczy krój */ }

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.environment = environment(renderer);
  const camera = new THREE.PerspectiveCamera(26, 2, 0.1, 60);

  const sun = new THREE.DirectionalLight('#fff', 2.4);
  sun.position.set(2.5, 7, 3.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 4, bottom: -4, near: 1, far: 16 });
  sun.shadow.radius = 7;
  scene.add(sun);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 20), new THREE.ShadowMaterial({ opacity: 0.34 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -1.22; floor.receiveShadow = true;
  scene.add(floor);

  const rig = new THREE.Group();   // obrót całości
  const bar = new THREE.Group();   // to, co skacze i się unosi
  rig.add(bar); scene.add(rig);

  // gryf
  const steel = new THREE.MeshStandardMaterial({ color: '#d9d6d2', metalness: 1, roughness: .24 });
  const dull = new THREE.MeshStandardMaterial({ color: '#a7a19b', metalness: 1, roughness: .5 });
  const rod = (r, len, x, mat) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 40), mat);
    m.rotation.z = -Math.PI / 2; m.position.x = x; m.castShadow = true; bar.add(m);
  };
  rod(.055, COLLAR * 2, 0, steel);
  rod(.0575, 1.0, -.72, dull); rod(.0575, 1.0, .72, dull);
  for (const s of [-1, 1]) {
    rod(.1, 2.42, s * (COLLAR + 1.21), steel);
    rod(.19, .1, s * COLLAR, steel);
    rod(.112, .05, s * (COLLAR + 2.44), dull);
  }

  // talerze
  const rubber = new THREE.MeshStandardMaterial({ color: '#1b1715', roughness: .62, metalness: .05 });
  const bodyGeo = plateBody();
  const treadGeo = new THREE.CylinderGeometry(1.002, 1.002, HALF * 2 - .1, 96, 1, true).rotateZ(-Math.PI / 2);
  const faceGeo = new THREE.RingGeometry(.27, .79, 96).rotateY(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(.255, .255, HALF * 1.55, 48).rotateZ(-Math.PI / 2);
  const ghostGeo = new THREE.TorusGeometry(.97, .007, 6, 96).rotateY(Math.PI / 2);
  const hitGeo = new THREE.CylinderGeometry(1.02, 1.02, PITCH, 24).rotateZ(-Math.PI / 2);
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  const texture = (w, h) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso;
    return { c, x: c.getContext('2d'), t };
  };

  const paintTread = (tex, label, hot) => {
    const { c, x, t } = tex;
    x.clearRect(0, 0, c.width, c.height);
    x.fillStyle = hot ? '#fff' : 'rgba(255,255,255,.0)';
    x.fillRect(0, 0, c.width, c.height);
    x.fillStyle = hot ? INK : '#fff';
    x.font = FONT(92); x.textAlign = 'center'; x.textBaseline = 'middle';
    const n = 10;
    for (let i = 0; i < n; i++) {
      x.save();
      x.translate((i / n) * c.width, c.height / 2);
      x.scale(1, 1.18);
      x.rotate(-Math.PI / 2);
      x.fillText(label, 0, 5);
      if (i === 0) { x.restore(); x.save(); x.translate(c.width, c.height / 2); x.scale(1, 1.18); x.rotate(-Math.PI / 2); x.fillText(label, 0, 5); }
      x.restore();
    }
    t.needsUpdate = true;
  };

  const paintFace = (tex, top, bottom) => {
    const { c, x, t } = tex;
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.clearRect(0, 0, c.width, c.height);
    x.translate(c.width / 2, c.height / 2);
    x.strokeStyle = '#fff'; x.lineWidth = 9;
    x.beginPath(); x.arc(0, 0, 490, 0, 7); x.stroke();
    x.lineWidth = 5; x.beginPath(); x.arc(0, 0, 196, 0, 7); x.stroke();
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = FONT(128); arc(x, top, 345, false);
    x.font = FONT(108); arc(x, bottom, 345, true);
    t.needsUpdate = true;
  };

  const plates = Array.from({ length: SLOTS }, (_, i) => {
    const tread = texture(2048, 128), face = texture(1024, 1024);
    const treadMat = new THREE.MeshStandardMaterial({ map: tread.t, transparent: true, roughness: .7 });
    const faceMat = new THREE.MeshStandardMaterial({ map: face.t, transparent: true, roughness: .75 });
    const pair = [-1, 1].map(side => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(bodyGeo, rubber); body.castShadow = body.receiveShadow = true;
      const f = new THREE.Mesh(faceGeo, faceMat); f.position.x = HALF * .7 + .003;
      g.add(body, new THREE.Mesh(treadGeo, treadMat), f, new THREE.Mesh(hubGeo, steel));
      g.position.x = side * slotX(i); g.visible = false;
      bar.add(g);
      return { g, side };
    });
    const ghosts = [-1, 1].map(side => {
      const m = new THREE.Mesh(ghostGeo, new THREE.MeshBasicMaterial({ color: INK, transparent: true, opacity: .3 }));
      m.position.x = side * slotX(i); bar.add(m); return m;
    });
    const arcMesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: '#fff' }));
    arcMesh.position.x = slotX(i); arcMesh.visible = false; bar.add(arcMesh);
    const hit = new THREE.Mesh(hitGeo, new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.x = slotX(i); hit.userData.slot = i; bar.add(hit);
    return { i, pair, ghosts, arcMesh, hit, tread, face, on: false, frac: 0, anim: null, label: '', hot: null, spin: 0, out: 0 };
  });

  // pył z magnezji
  const DUST = 150;
  const dustPos = new Float32Array(DUST * 3), dustVel = new Float32Array(DUST * 3);
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const puff = texture(64, 64);
  const grad = puff.x.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
  puff.x.fillStyle = grad; puff.x.fillRect(0, 0, 64, 64);
  const dustMat = new THREE.PointsMaterial({ map: puff.t, size: .13, transparent: true, opacity: 0, depthWrite: false });
  const dust = new THREE.Points(dustGeo, dustMat); dust.frustumCulled = false; bar.add(dust);
  let dustLife = 0;
  const burst = (x, power, y = 0) => {
    for (let i = 0; i < DUST; i++) {
      const a = Math.random() * Math.PI * 2, side = i % 2 ? 1 : -1, r = .75 + Math.random() * .3;
      dustPos.set([side * x + (Math.random() - .5) * .2, y + Math.sin(a) * r, Math.cos(a) * r], i * 3);
      const v = power * (.4 + Math.random());
      dustVel.set([(Math.random() - .5) * v, Math.sin(a) * v + .5, Math.cos(a) * v], i * 3);
    }
    dustLife = 1;
  };

  // sprężyna całej sztangi
  let y = 0, vy = 0, tilt = 0, vt = 0, lift = null, selected = 0, key = null;
  const kick = p => { vy -= 1.5 * p; vt += (Math.random() < .5 ? -1 : 1) * .3 * p; };

  const land = (p, power = 1) => { kick(power); burst(slotX(p.i), 1.1 * power); onHit?.(power); };

  function setOn(p, on, delay = 0) {
    if (p.on === on) return;
    p.on = on;
    if (still) { p.anim = null; p.pair.forEach(({ g, side }) => { g.visible = on; g.position.set(side * slotX(p.i), 0, 0); }); return; }
    const covered = plates.some(q => q.i > p.i && q.on && !q.anim);
    p.anim = { on, t: -delay, dur: on ? .46 : .3, drop: covered };
    if (on) p.pair.forEach(({ g }) => { g.visible = false; });
  }

  function paint(p, d, i) {
    const hot = i === selected, label = `${d.short}|${hot}`;
    if (p.label !== label) { paintTread(p.tread, d.short, hot); p.label = label; }
    const face = `${d.name}|${d.text}`;
    if (p.faceKey !== face) { paintFace(p.face, d.name, d.text); p.faceKey = face; }
    p.ghosts.forEach(m => { m.material.color.set(hot ? '#fff' : INK); m.material.opacity = hot ? 1 : .32; });
    if (p.frac !== d.frac) {
      p.frac = d.frac;
      p.arcMesh.geometry.dispose();
      if (d.frac > 0 && d.frac < 1) p.arcMesh.geometry = new THREE.TorusGeometry(.97, .03, 10, 96, Math.PI * 2 * d.frac).rotateY(Math.PI / 2);
    }
    p.arcMesh.visible = d.frac > 0 && d.frac < 1;
  }

  // days: [{short, name, text, frac}]
  function set(days, sel, weekKey) {
    selected = sel;
    const swap = key !== null && key !== weekKey;
    key = weekKey;
    let n = 0;
    days.forEach((d, i) => {
      const p = plates[i], on = d.frac >= 1;
      paint(p, d, i);
      if (swap && p.on && on) { p.on = false; setOn(p, true, .1 + n++ * .09); }
      else if (on && !p.on) setOn(p, true, n++ * .13);
      else if (!on) setOn(p, false);
    });
    wake();
  }

  function raise() { if (!still) { lift = { t: 0, hit: false }; wake(); } }

  // kadr
  let target = 0, baseYaw = -.7, px = 0, py = 0, tx = 0, ty = 0;
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    const a = w / h;
    camera.aspect = a;
    const wide = Math.min(1, Math.max(0, (a - 1.3) / 1.3));
    target = 1.62 - wide * 1.3;
    camera.position.set(target, .95, 9.6 + wide * .7);
    camera.lookAt(target, .24 + wide * .04, 0);
    camera.updateProjectionMatrix();
    wake();
  }
  const ro = new ResizeObserver(resize); ro.observe(canvas);

  const ray = new THREE.Raycaster(), v2 = new THREE.Vector2();
  const pick = e => {
    const b = canvas.getBoundingClientRect();
    v2.set((e.clientX - b.left) / b.width * 2 - 1, -(e.clientY - b.top) / b.height * 2 + 1);
    ray.setFromCamera(v2, camera);
    return ray.intersectObjects(plates.map(p => p.hit))[0]?.object.userData.slot;
  };
  canvas.addEventListener('click', e => { const i = pick(e); if (i !== undefined) onPick(i); });
  canvas.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') canvas.style.cursor = pick(e) !== undefined ? 'pointer' : ''; });
  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    tx = e.clientX / innerWidth * 2 - 1; ty = e.clientY / innerHeight * 2 - 1;
  }, { passive: true });

  let seen = true, raf = 0, last = 0, time = 0;
  const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake(); }); io.observe(canvas);
  document.addEventListener('visibilitychange', wake);
  function wake() { if (!raf && seen && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } }

  function frame(now) {
    raf = 0;
    const dt = Math.min(.033, Math.max(0, (now - last) / 1000)); last = now; time += dt;

    for (const p of plates) {
      const want = p.i === selected && p.on ? .05 : 0;
      p.out += (want - p.out) * Math.min(1, dt * 10);
      if (p.anim) {
        const a = p.anim; a.t += dt;
        const t = Math.min(1, a.t / a.dur);
        if (a.t >= 0) p.pair.forEach(({ g, side }) => {
          g.visible = true;
          const k = a.on ? 1 - inQuad(t) : outCubic(t);
          const far = a.drop ? 0 : (SLOTS - p.i) * PITCH + 1.5;
          g.position.set(side * (slotX(p.i) + k * far), a.drop ? k * 3 : k * .25, 0);
          g.rotation.x = k * 2.4;
          g.scale.setScalar(a.on ? 1 : 1 - k * .6);
        });
        if (t >= 1) {
          p.pair.forEach(({ g }) => { g.visible = a.on; g.scale.setScalar(1); g.rotation.x = 0; });
          p.anim = null;
          if (a.on) land(p);
        }
      } else if (p.on) p.pair.forEach(({ g, side }) => {
        g.position.set(side * slotX(p.i), 0, 0);
        g.scale.setScalar(1 + p.out);
      });
      const empty = !p.on || (p.anim && p.anim.t < 0);
      p.ghosts.forEach(m => { m.visible = empty; });
    }

    // uniesienie za pełny tydzień
    let up = 0;
    if (lift) {
      lift.t += dt;
      const t = lift.t;
      if (t < .9) up = outCubic(t / .9) * .62;
      else if (t < 1.7) up = .62 + Math.sin(t * 38) * .008;
      else if (t < 2) up = .62 * (1 - inQuad((t - 1.7) / .3));
      else { if (!lift.hit) { lift.hit = true; kick(2.1); burst(COLLAR + 1.1, 2.6, -.4); onHit?.(2); } if (t > 2.6) lift = null; }
    }

    vy += (-y * 170 - vy * 13) * dt; y += vy * dt;
    vt += (-tilt * 120 - vt * 8) * dt; tilt += vt * dt;
    px += (tx - px) * Math.min(1, dt * 4); py += (ty - py) * Math.min(1, dt * 4);
    const idle = still ? 0 : Math.sin(time * .7);
    bar.position.y = y * .35 + up + idle * .012;
    bar.rotation.z = tilt * .28;
    rig.rotation.y = baseYaw + (still ? 0 : px * .12 + Math.sin(time * .35) * .03);
    rig.rotation.x = still ? 0 : py * .05;

    if (dustLife > 0) {
      dustLife -= dt * .85;
      for (let i = 0; i < DUST; i++) for (let k = 0; k < 3; k++) {
        dustVel[i * 3 + k] *= 1 - dt * 2.2;
        if (k === 1) dustVel[i * 3 + 1] -= dt * .35;
        dustPos[i * 3 + k] += dustVel[i * 3 + k] * dt;
      }
      dustGeo.attributes.position.needsUpdate = true;
      dustMat.opacity = Math.max(0, dustLife) * .75;
    }

    renderer.render(scene, camera);
    if (seen && !document.hidden && !still) raf = requestAnimationFrame(frame);
  }

  resize();
  return { set, raise };
}
