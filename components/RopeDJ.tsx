'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import * as THREE from 'three';

const MENU_ITEMS = [
  { label: '🎟 Tickets & shows', href: '/tour', external: false },
  { label: '🎤 Book an event', href: '/booking', external: false },
  { label: '🔎 Find my ticket', href: '/tickets', external: false },
  { label: '💬 Chat on WhatsApp', href: 'https://wa.me/2347018294200?text=Hi%20DJ%20Sambat%2C%20I%20have%20an%20event%20booking%20inquiry.', external: true },
];

function routeEnabled(pathname: string) {
  return !pathname.startsWith('/auth') && !pathname.startsWith('/studio-sambat-hq');
}

export default function RopeDJ() {
  const pathname = usePathname();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hitRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLElement>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const routeRef = useRef(pathname);

  const tagElsRef = useRef<(HTMLDivElement | null)[]>([]);
  const sectionsRef = useRef<HTMLElement[]>([]);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const openedAtRef = useRef(0);

  const [tags, setTags] = useState<{ id: number; text: string }[]>(() => {
    const els = [...document.querySelectorAll<HTMLElement>('[data-rope-tag]')];
    return els.map((el, i) => ({ id: i, text: el.dataset.ropeTag || '' }));
  });

  useEffect(() => {
    routeRef.current = pathname;
  }, [pathname]);

  useEffect(() => {
    sectionsRef.current = [...document.querySelectorAll<HTMLElement>('[data-rope-tag]')];
  }, []);

  useEffect(() => {
    const obs = new MutationObserver(() => {
      const els = [...document.querySelectorAll<HTMLElement>('[data-rope-tag]')];
      sectionsRef.current = els;
      setTags(els.map((el, i) => ({ id: i, text: el.dataset.ropeTag || '' })));
    });
    obs.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-rope-tag'] });
    return () => obs.disconnect();
  }, [setTags]);

  // ---- three.js scene setup (runs once) ----
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
    const clamp = THREE.MathUtils.clamp;
    const lerp = THREE.MathUtils.lerp;

    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const mobile = () => window.innerWidth < 700;
    const bookingRoute = () => /^\/booking|^\/book/.test(routeRef.current);

    const hiddenByOverlay = () =>
      Boolean(document.querySelector('[aria-modal="true"], [role="dialog"], .mobile-menu, .checkout-backdrop, [style*="z-index: 1000"], [style*="z-index: 9999"]'));
    const focusedField = () => {
      const active = document.activeElement;
      return Boolean(mobile() && active instanceof HTMLElement && active.closest('input, textarea, select, [contenteditable="true"]'));
    };

    let renderer!: THREE.WebGLRenderer;
    let webglFailed = false;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    } catch {
      webglFailed = true;
    }
    if (webglFailed) {
      setTimeout(() => setWebglFailed(true), 0);
      return undefined;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, mobile() ? 1.5 : 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const scene = new THREE.Scene();
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 4000);
    scene.add(new THREE.HemisphereLight(0xfff2e0, 0x3a2015, 1.5));
    const key = new THREE.DirectionalLight(0xffffff, 2.2);
    key.position.set(-80, 180, 160);
    key.castShadow = true;
    Object.assign(key.shadow.camera as THREE.OrthographicCamera, { left: -90, right: 90, top: 150, bottom: -40, far: 600 });
    key.shadow.mapSize.set(1024, 1024);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xff7a1a, 3);
    rim.position.set(120, 80, -100);
    scene.add(rim);

    const mat = (c: number, o: Record<string, unknown> = {}) =>
      new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.45, clearcoat: 0.5, clearcoatRoughness: 0.35, ...o });
    const skin = mat(0x8a5233);
    const hoodie = mat(0xf4631e, { roughness: 0.7, clearcoat: 0.1 });
    const dark = mat(0x1d1a22);
    const white = mat(0xfbf6ee);
    const red = mat(0xe2322b, { clearcoat: 1 });
    const gold = mat(0xffc247, { metalness: 0.6, roughness: 0.25, emissive: 0x6a3b00 });

    const mesh = (g: THREE.BufferGeometry, m: THREE.Material, p: THREE.Object3D = scene, x = 0, y = 0, z = 0) => {
      const o = new THREE.Mesh(g, m);
      o.position.set(x, y, z);
      o.castShadow = true;
      p.add(o);
      return o;
    };
    const ball = (r: number, m: THREE.Material, p: THREE.Object3D, x: number, y: number, z: number, s?: [number, number, number]) => {
      const o = mesh(new THREE.SphereGeometry(r, 32, 24), m, p, x, y, z);
      if (s) o.scale.set(...s);
      return o;
    };
    const capsule = (r: number, l: number, m: THREE.Material, p: THREE.Object3D, x: number, y: number, z: number) =>
      mesh(new THREE.CapsuleGeometry(r, l, 8, 20), m, p, x, y, z);

    const hero = new THREE.Group();
    scene.add(hero);
    hero.position.x = -31;
    hero.rotation.y = 0.42;

    const legs = new THREE.Group();
    hero.add(legs);
    for (const s of [-1, 1]) {
      capsule(6.6, 13, dark, legs, s * 8.5, 16, 0);
      ball(7.4, white, legs, s * 10, 5, 4, [1, 0.7, 1.5]);
      ball(7.6, red, legs, s * 10, 3, 4, [1.02, 0.35, 1.52]);
    }
    const body = new THREE.Group();
    body.position.y = 24;
    hero.add(body);
    const torso = new THREE.Group();
    body.add(torso);
    capsule(10.5, 9, hoodie, torso, 0, 10, 0);
    ball(15, hoodie, torso, 0, 21, 0, [1.08, 0.9, 0.8]);
    const badge = mesh(new THREE.CylinderGeometry(5, 5, 1.4, 32), dark, torso, 0, 21, 13.2);
    badge.rotation.x = Math.PI / 2;
    ball(1.8, gold, torso, 0, 21, 14, [1, 1, 0.4]);
    capsule(7.5, 5, skin, torso, 0, 32, 0);
    ball(11, dark, torso, 0, 3, 0, [1.08, 0.5, 0.95]);
    mesh(new THREE.TorusGeometry(9, 1.8, 12, 32), gold, torso, 0, 32, 5).rotation.x = 1.15;
    const head = new THREE.Group();
    head.position.y = 52;
    body.add(head);
    ball(21, skin, head, 0, 0, 0, [1, 0.96, 0.95]);
    mesh(new THREE.SphereGeometry(21.8, 32, 16, 0, Math.PI * 2, 0, 1.15), dark, head, 0, 1, -1).rotation.x = -0.25;
    const eyes: THREE.Group[] = [];
    for (const s of [-1, 1]) {
      const e = new THREE.Group();
      e.position.set(s * 7.5, 0, 18.6);
      head.add(e);
      eyes.push(e);
      ball(4.2, white, e, 0, 0, 0, [1, 1.15, 0.55]);
      ball(2.3, dark, e, 0, -0.3, 2.1);
      ball(0.7, white, e, 0.8, 0.8, 4.2);
      ball(4.2, skin, head, s * 20.5, -2, 0, [0.6, 1, 0.8]);
      const cup = mesh(new THREE.CylinderGeometry(10, 10, 8, 32), red, head, s * 23, -1, 0);
      cup.rotation.z = Math.PI / 2;
      mesh(new THREE.TorusGeometry(6, 1.3, 10, 32), gold, head, s * 27.4, -1, 0).rotation.y = Math.PI / 2;
      mesh(new THREE.TorusGeometry(8.5, 2.6, 12, 32), dark, head, s * 19.5, -1, 0).rotation.y = Math.PI / 2;
    }
    mesh(new THREE.TorusGeometry(23.5, 2.8, 12, 48, Math.PI), dark, head, 0, 0, -1);
    ball(2.4, skin, head, 0, -5.5, 20, [1.2, 0.9, 0.9]);
    mesh(new THREE.TorusGeometry(5, 0.9, 8, 24, Math.PI), dark, head, 0, -9, 18.6).rotation.z = Math.PI;

    const bone = (a: THREE.Vector3, b: THREE.Vector3, m: THREE.Mesh) => {
      const d = b.clone().sub(a);
      m.position.copy(a).addScaledVector(d, 0.5);
      m.scale.y = d.length() / 20;
      m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
    };
    const armG = new THREE.Group();
    scene.add(armG);
    const limb = (a: number, b: number) => mesh(new THREE.CylinderGeometry(a, b, 20, 24), skin, armG);
    const arms = [-1, 1].map((s) => ({
      s,
      up: limb(4.4, 4.6),
      lo: limb(4.6, 3.3),
      bicep: ball(5, skin, armG, 0, 0, 0),
      forearm: ball(4.4, skin, armG, 0, 0, 0),
      elbow: ball(3.9, skin, armG, 0, 0, 0),
      shoulder: ball(5.9, skin, armG, 0, 0, 0),
      hand: ball(5.2, skin, armG, 0, 0, 0),
      pos: V(s * 24, 40, 8),
    }));
    function solve(a: (typeof arms)[0], target: THREE.Vector3) {
      const sh = V(a.s * 16, 49, 1).applyEuler(hero.rotation).add(hero.position);
      const d = target.clone().sub(sh);
      const L = 27;
      const len = clamp(d.length(), 1, L * 2 - 0.5);
      d.normalize();
      const end = sh.clone().addScaledVector(d, len);
      const pole = V(a.s, -0.4, 0.25);
      pole.addScaledVector(d, -pole.dot(d)).normalize();
      const el = sh.clone().addScaledVector(d, len / 2).addScaledVector(pole, Math.sqrt(L * L - len * len / 4));
      bone(sh, el, a.up);
      bone(el, end, a.lo);
      const swell = (o: THREE.Mesh, from: THREE.Vector3, to: THREE.Vector3, f: number, w: number) => {
        const u = to.clone().sub(from);
        o.position.copy(from).addScaledVector(u, f);
        o.quaternion.setFromUnitVectors(V(0, 1, 0), u.normalize());
        o.scale.set(w, 1.5, w);
      };
      const flex = 1 + (1 - len / (L * 2)) * 0.35;
      swell(a.bicep, sh, el, 0.52, flex);
      swell(a.forearm, el, end, 0.3, 1);
      a.shoulder.position.copy(sh);
      a.elbow.position.copy(el);
      a.hand.position.copy(end);
    }

    const floor = mesh(new THREE.PlaneGeometry(400, 200), new THREE.ShadowMaterial({ opacity: 0.45 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    floor.castShadow = false;

    const N = 900;
    const RAD = 2.5;
    const geo = new THREE.BufferGeometry();
    const posA = new Float32Array((N + 1) * 11 * 3);
    const idx: number[] = [];
    for (let i = 0; i < N; i++) for (let j = 0; j < 10; j++) {
      const a = i * 11 + j;
      const b = a + 11;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
    geo.setIndex(idx);
    geo.setAttribute('position', new THREE.BufferAttribute(posA, 3));
    const rope = mesh(geo, mat(0xe9b45a, { roughness: 0.8, clearcoat: 0 }));
    rope.frustumCulled = false;
    rope.receiveShadow = true;

    const RX = 3;
    const RZ = 14;
    let topY = 600;

    function ropePath(pile: number, sway: number, t: number, drop: number) {
      const p: THREE.Vector3[] = [];
      const loops = pile;
      const steps = Math.ceil(loops * 40);
      for (let i = 0; i <= steps; i++) {
        const u = i / 40;
        const a = u * Math.PI * 2 + 0.6;
        const wob = Math.sin(u * 2.3) * 2.5;
        const rx = 25 + wob + Math.sin(u * 5.1) * 1.5;
        const rz = 15 + wob * 0.6;
        p.push(V(-16 + Math.cos(a) * rx, RAD + u * 1.15 + Math.sin(a * 3 + u) * 0.5, 14 + Math.sin(a) * rz));
      }
      const s = p[p.length - 1];
      const bend = [s, V(s.x * 0.5 + RX * 0.5, s.y + 2, 30), V(RX, s.y + 14, RZ + 3), V(RX, 36, RZ)];
      const c = new THREE.CubicBezierCurve3(...bend);
      for (let i = 1; i <= 30; i++) p.push(c.getPoint(i / 30));
      const top = topY;
      for (let y = 40; y < top; y += 4) {
        const free = clamp((y - 95) / 120, 0, 1);
        p.push(V(RX + sway * free * Math.sin(y * 0.028 - t * 9), y, RZ));
      }
      return drop < 1 ? p.map((q) => V(q.x, q.y + (1 - drop) * top, q.z)) : p;
    }

    const fallPath = (p: number, t: number) => {
      const tip = (1 - p * p) * topY;
      const out: THREE.Vector3[] = [];
      for (let i = 0; i <= 120; i++) {
        const u = i / 120;
        const y = tip + topY * 1.15 - tip * u;
        out.push(V(RX + Math.sin(u * 14 - t * 14) * 7 * (1 - u) * (1 - p * 0.5), Math.max(y, RAD), RZ));
      }
      return out;
    };

    function buildRope(path: THREE.Vector3[], travel: number) {
      const len = [0];
      for (let i = 1; i < path.length; i++) len.push(len[i - 1] + path[i].distanceTo(path[i - 1]));
      const total = len[len.length - 1];
      let k = 1;
      const T = V();
      const A = V();
      const B = V();
      const P = V();
      for (let i = 0; i <= N; i++) {
        const d = (total * i) / N;
        while (k < path.length - 1 && len[k] < d) k++;
        const f = (d - len[k - 1]) / ((len[k] - len[k - 1]) || 1);
        P.lerpVectors(path[k - 1], path[k], f);
        T.subVectors(path[k], path[k - 1]).normalize();
        A.set(0, 0, 1).cross(T);
        if (A.lengthSq() < 1e-4) A.set(1, 0, 0);
        A.normalize();
        B.crossVectors(T, A);
        const moving = P.y > 36 ? travel : 0;
        for (let j = 0; j <= 10; j++) {
          const th = (j / 10) * Math.PI * 2;
          const r = RAD * (1 + 0.22 * Math.cos(2 * th + (d + moving) * 0.9));
          const o = (i * 11 + j) * 3;
          posA[o] = P.x + (A.x * Math.cos(th) + B.x * Math.sin(th)) * r;
          posA[o + 1] = P.y + (A.y * Math.cos(th) + B.y * Math.sin(th)) * r;
          posA[o + 2] = P.z + (A.z * Math.cos(th) + B.z * Math.sin(th)) * r;
        }
      }
      geo.attributes.position.needsUpdate = true;
      geo.computeVertexNormals();
    }

    const project = (x: number, y: number, z: number) => {
      const p = V(x, y, z).project(cam);
      const b = canvas.getBoundingClientRect();
      return { x: b.left + ((p.x + 1) / 2) * b.width, y: b.top + ((1 - p.y) / 2) * b.height };
    };

    const layout = (fall: number) => {
      const hit = hitRef.current;
      const menu = menuRef.current;
      if (!hit) return;
      const headPos = head.getWorldPosition(V());
      const r = 25 * head.scale.x;
      const a = project(headPos.x - r - 4, headPos.y + r + 4, headPos.z);
      const b = k > 0.5 ? project(headPos.x + r + 4, headPos.y - r - 4, headPos.z) : project(hero.position.x + 28, 0, 0);
      Object.assign(hit.style, { left: `${a.x}px`, top: `${a.y}px`, width: `${Math.max(44, b.x - a.x)}px`, height: `${Math.max(44, b.y - a.y)}px` });
      if (menu && !menu.hidden) menu.style.bottom = `${Math.max(12, window.innerHeight - a.y + 10)}px`;

      const H = window.innerHeight;
      const cur = (() => {
        const els = sectionsRef.current;
        let current = 0;
        els.forEach((s, i) => { if (s.getBoundingClientRect().top < H * 0.55) current = i; });
        if (window.scrollY >= Math.max(1, document.documentElement.scrollHeight - window.innerHeight) - 2) current = Math.max(0, els.length - 1);
        return current;
      })();
      const sections = sectionsRef.current;
      const next = sections[cur + 1];
      const p = next ? clamp((H * 0.95 - next.getBoundingClientRect().top) / (H * 0.4), 0, 1) : 0;
      const park = H * 0.36;
      const tagShow = fall >= 1 ? clamp(1 - k * 2, 0, 1) : 0;
      const tagEls = tagElsRef.current;
      sections.forEach((s, i) => {
        const tag = tagEls[i];
        if (!tag) return;
        let y: number | null = null;
        let o = 0;
        if (i === cur) { y = park + p * H * 0.16; o = 1 - p; }
        else if (i === cur + 1 && p > 0) { y = -30 + p * (park + 30); o = p; }
        tag.style.opacity = String(o * tagShow);
        if (y === null) return;
        const small = window.innerWidth < 700;
        if (small) y = clamp(y, 12, H - 90);
        const ropeProj = project(RX, topY * 0.5, RZ);
        const tx = clamp(ropeProj.x + 9, 8, window.innerWidth - 8);
        tag.style.transform = `translate(${tx}px,${y}px) translate(-100%,-50%) rotate(${Math.sin(y * 0.04) * 4}deg)`;
      });
    };


    const view: { icon: number; x: number; y: number } = { icon: 0.68, x: 0, y: 0 };
    let k = 0;
    let lastY = window.scrollY;
    let travel = 0;
    let target = 0;
    let dir = 0;
    let lastMove = -9;
    let grip = 1;
    let effort = 0;
    let raf: number | null = null;
    let nextBlink = 2;
    let start: number | null = null;
    let prev = 0;
    let playIntro = !still && sessionStorage.getItem('sambat-rope-intro-played') !== '1';

    const max = () => Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const onScroll = () => {
      const y = clamp(window.scrollY, 0, max());
      const d = y - lastY;
      if (Math.abs(d) < 2) return;
      setMenuOpen(false);
      if (hitRef.current) hitRef.current.setAttribute('aria-expanded', 'false');
      if (menuRef.current) menuRef.current.hidden = true;
      dir = Math.sign(d);
      lastY = y;
      lastMove = performance.now() / 1000;
      target += clamp(d, -240, 240) * 0.35;
      scheduleAnim();
    };

    const resizeFn = () => {
      const small = window.innerWidth < 700;
      const w = small ? 96 : 188;
      const h = window.innerHeight;
      const ppu = (small ? 92 : 190) / 115;
      renderer.setSize(w, h, true);
      const vw = w / ppu;
      const vh = h / ppu;
      const tilt = 0.22;
      const center = vh / 2 - 14;
      Object.assign(cam, { left: -vw / 2, right: vw / 2, top: vh / 2, bottom: -vh / 2 });
      cam.updateProjectionMatrix();
      const cx = -25;
      cam.position.set(cx, center + Math.sin(tilt) * 1000, Math.cos(tilt) * 1000);
      cam.lookAt(cx, center, 0);
      topY = vh * 1.15;
      const icon = small ? 0.9 : 0.68;
      view.icon = icon;
      view.x = cx + vw / 2 - 31 * icon - 8;
      view.y = center - vh / 2 + 27 * icon + 8;
      scheduleAnim();
    };

    const setMenu = (o: boolean) => {
      clearTimeout(closeTimerRef.current ?? undefined);
      if (o && menuRef.current?.hidden) openedAtRef.current = performance.now();
      if (menuRef.current) menuRef.current.hidden = !o;
      hitRef.current?.setAttribute('aria-expanded', String(o));
      setMenuOpen(o);
      scheduleAnim();
    };
    const later = () => {
      clearTimeout(closeTimerRef.current ?? undefined);
      closeTimerRef.current = setTimeout(() => setMenu(false), 300);
    };
    const outside = (e: Event) => {
      const target = e.target as Node | null;
      if (menuRef.current && !menuRef.current.contains(target) && target !== hitRef.current) setMenu(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && menuRef.current && !menuRef.current.hidden) {
        setMenu(false);
        hitRef.current?.focus();
      }
    };
    const onHitClick = () => {
      if (menuRef.current?.hidden || (canHover && performance.now() - openedAtRef.current < 600)) {
        setMenu(menuRef.current?.hidden ?? true);
      } else {
        setMenu(menuRef.current?.hidden ?? true);
      }
    };
    const onHitKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        setMenu(menuRef.current?.hidden ?? true);
      }
    };
    const onMenuClick = () => setMenu(false);
    const onHitPointerEnter = () => setMenu(true);
    const onHitPointerLeave = () => later();
    const onMenuPointerEnter = () => setMenu(true);
    const onMenuPointerLeave = () => later();

    function scheduleAnim() {
      if (raf === null) raf = requestAnimationFrame(frame);
    }

    const frame = (ms: number) => {
      raf = null;
      if (document.hidden) return;
      const t = ms / 1000;
      const dt = Math.min(0.05, t - prev || 0.016);
      prev = t;
      start ??= playIntro ? t : t - 3;
      const age = t - start;
      const fall = still ? 1 : clamp((age - 0.5) / 1.1, 0, 1);
      const land = still ? 1 : clamp((age - 1.6) / 0.7, 0, 1);
      const moving = t - lastMove < 0.18;
      const released = !still && dir < 0 && t - lastMove < 0.6;
      const idle = still || ((menuRef.current?.hidden ?? true) && t - Math.max(lastMove, start + 2) > 2.5);

      k = still ? 1 : menuRef.current?.hidden ? lerp(k, idle ? 1 : 0, 1 - Math.exp(-dt * (idle ? 6 : 14))) : k;
      const forceFace = mobile() && bookingRoute() && !focusedField();
      if (forceFace) k = 1;

      const before = travel;
      if (!still) travel = lerp(travel, target, 1 - Math.exp(-dt * 10));
      const speed = (travel - before) / dt;
      grip = lerp(grip, released || (!still && age < 1.9) ? 0 : 1, 1 - Math.exp(-dt * 14));
      effort = lerp(effort, !released && moving ? clamp(Math.abs(speed) / 180, 0.25, 1) : 0, 1 - Math.exp(-dt * 8));

      const cyc = ((travel / 55) % 1 + 1) % 1;
      arms.forEach((a, i) => {
        const c = (cyc + i * 0.5) % 1;
        const pulling = c < 0.5;
        const u = pulling ? c * 2 : (c - 0.5) * 2;
        const y = pulling ? lerp(72, 42, u) : lerp(42, 72, u * u * (3 - 2 * u));
        const hold = V(RX + a.s * 1.5, y, RZ + (pulling ? 1 : 1 + Math.sin(u * Math.PI) * 9));
        if (!pulling) hold.x += a.s * Math.sin(u * Math.PI) * 9;
        const free = V(hero.position.x + a.s * 31, 62 + Math.sin(t * 3 + i) * 1.5, 10);
        const want = free.clone().lerp(hold, grip);
        a.pos.lerp(want, 1 - Math.exp(-dt * 30));
        solve(a, a.pos);
      });

      const sh = 1 - k;
      const show = k < 0.97;
      const fold = (g: THREE.Group, x: number, y: number) => {
        g.visible = show;
        g.scale.setScalar(Math.max(sh, 0.001));
        g.position.set(x * k, y * k, 0);
      };
      fold(legs, 0, 40);
      fold(torso, 0, 28);
      fold(armG, hero.position.x, 50);
      rope.visible = show;
      rope.position.y = k * k * topY * 1.2;
      floor.material.opacity = 0.45 * sh;
      const breathe = still ? 0 : Math.sin(t * 2.2) * 0.7;
      body.position.y = 24 + breathe * 0.4 - effort * Math.sin(cyc * Math.PI * 4) ** 2 * 3;
      body.rotation.x = effort * 0.12;
      body.rotation.z = Math.sin(cyc * Math.PI * 2) * effort * 0.07;
      hero.updateMatrixWorld();
      const goal = hero.worldToLocal(V(view.x, view.y, 0)).sub(body.position);
      head.position.lerpVectors(V(0, 52, 0), goal, k);
      head.scale.setScalar(lerp(1, view.icon, k));
      const beat = still || moving ? 0 : Math.max(0, Math.sin(t * 5.5)) * (Math.sin(t * 0.45) > 0.4 ? 0.11 : 0);
      head.rotation.x = lerp(head.rotation.x, released || (age < 1.5 && !still) ? -0.4 : beat + effort * 0.1, 0.2);
      head.rotation.z = lerp(head.rotation.z, released ? 0.18 : 0, 0.12);
      head.rotation.y = lerp(head.rotation.y, released ? -0.4 : k > 0.5 ? -0.42 : -0.2, 0.1);
      if (t > nextBlink + 0.13) nextBlink = t + 2.5 + Math.random() * 3;
      const shut = !still && t > nextBlink ? 0.12 : effort > 0.75 ? 0.45 : 1;
      eyes.forEach((e) => (e.scale.y = sh * shut));

      const prog = clamp(window.scrollY / max(), 0, 1);
      const bounce = Math.sin(land * Math.PI * 2.5) * (1 - land) * 4;
      if (!still && fall < 1) buildRope(fallPath(fall, t), travel);
      else buildRope(ropePath(0.15 + (1.45 + prog * 6) * land, released ? 5 : 1.2 * (moving ? 1 : 0.3) + Math.abs(bounce), t, 1), travel);
      if (!still && age < 0.5) rope.visible = false;
      layout(fall);
      renderer.render(scene, cam);

      // mark intro played once
      if (fall >= 1 && playIntro) {
        sessionStorage.setItem('sambat-rope-intro-played', '1');
        playIntro = false;
      }

      // visibility gating
      const effectiveHidden = hiddenByOverlay() || (mobile() && focusedField());
      if (effectiveHidden) {
        canvas.style.visibility = 'hidden';
        if (hitRef.current) hitRef.current.style.visibility = 'hidden';
        if (menuRef.current) menuRef.current.style.visibility = 'hidden';
        tagElsRef.current.forEach((el) => { if (el) el.style.visibility = 'hidden'; });
        return;
      }
      canvas.style.visibility = 'visible';
      if (hitRef.current) hitRef.current.style.visibility = 'visible';
      if (menuRef.current) menuRef.current.style.visibility = 'visible';
      tagElsRef.current.forEach((el) => { if (el) el.style.visibility = 'visible'; });

      const shouldContinue = !idle || !menuRef.current?.hidden || moving || age < 2;
      if (shouldContinue) raf = requestAnimationFrame(frame);
    };

    // init
    lastY = clamp(window.scrollY, 0, max());
    resizeFn();
    if (playIntro) start = null;
    else start = performance.now() / 1000 - 3;

    // event listeners
    const hit = hitRef.current;
    const menu = menuRef.current;
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', resizeFn);
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', esc);
    if (hit) {
      hit.addEventListener('click', onHitClick);
      hit.addEventListener('keydown', onHitKeyDown);
      if (canHover) {
        hit.addEventListener('pointerenter', onHitPointerEnter);
        hit.addEventListener('pointerleave', onHitPointerLeave);
      }
    }
    if (menu) {
      menu.addEventListener('click', onMenuClick);
      if (canHover) {
        menu.addEventListener('pointerenter', onMenuPointerEnter);
        menu.addEventListener('pointerleave', onMenuPointerLeave);
      }
    }

    raf = requestAnimationFrame(frame);

    return () => {
      if (raf) cancelAnimationFrame(raf);
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', resizeFn);
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', esc);
      hit?.removeEventListener('click', onHitClick);
      hit?.removeEventListener('keydown', onHitKeyDown);
      hit?.removeEventListener('pointerenter', onHitPointerEnter);
      hit?.removeEventListener('pointerleave', onHitPointerLeave);
      menu?.removeEventListener('click', onMenuClick);
      menu?.removeEventListener('pointerenter', onMenuPointerEnter);
      menu?.removeEventListener('pointerleave', onMenuPointerLeave);
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose?.();
        if (m.material) {
          if (Array.isArray(m.material)) m.material.forEach((mm) => mm.dispose());
          else m.material.dispose();
        }
      });
      renderer.dispose();
    };
  }, []);

  // keep tagEls ref in sync when tags rebuild
  useEffect(() => {
    tagElsRef.current = tagElsRef.current.slice(0, tags.length);
  }, [tags]);

  if (!routeEnabled(pathname)) return null;

  if (webglFailed) {
    return (
      <>
        <button ref={hitRef} className="rope-hit" type="button" aria-label="Quick menu" />
        <nav ref={menuRef} className="rope-menu" aria-label="Quick links" hidden>
          {MENU_ITEMS.map((item) =>
            item.external ? (
              <a key={item.href} href={item.href} target="_blank" rel="noopener noreferrer" className="rope-menu-item" onClick={() => { if (menuRef.current) menuRef.current.hidden = true; setMenuOpen(false); }}>
                {item.label}
              </a>
            ) : (
              <Link key={item.href} href={item.href} className="rope-menu-item" onClick={() => { if (menuRef.current) menuRef.current.hidden = true; setMenuOpen(false); }}>
                {item.label}
              </Link>
            )
          )}
        </nav>
      </>
    );
  }

  return (
    <>
      <canvas ref={canvasRef} className="rope-canvas" aria-hidden="true" />
      <button ref={hitRef} className="rope-hit" type="button" aria-label="Quick menu" aria-expanded={menuOpen} />
      <nav ref={menuRef} className="rope-menu" aria-label="Quick links" hidden>
        {MENU_ITEMS.map((item) =>
          item.external ? (
            <a key={item.href} href={item.href} target="_blank" rel="noopener noreferrer" className="rope-menu-item" onClick={() => { if (menuRef.current) menuRef.current.hidden = true; setMenuOpen(false); }}>
              {item.label}
            </a>
          ) : (
            <Link key={item.href} href={item.href} className="rope-menu-item" onClick={() => { if (menuRef.current) menuRef.current.hidden = true; setMenuOpen(false); }}>
              {item.label}
            </Link>
          )
        )}
      </nav>
      {tags.map((t, i) => (
        <div
          key={t.id}
          ref={(el) => { tagElsRef.current[i] = el; }}
          className="rope-tag"
          aria-hidden="true"
        >
          {t.text}
        </div>
      ))}
    </>
  );
}
