/* ==========================================================
   지도 위 3D 장식 (위치를 알아보기 위한 상징적 크기)
   - kind: 'city'  흙벽돌 집이 모인 성읍
   - kind: 'tent'  족장들이 머문 장막 · 가축 우리
   - kind: 'zig'   우르의 지구라트 (달 신 난나의 신전 탑)
   ========================================================== */
const rng = (seed) => { let h = 2166136261; for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909)) >>> 0) / 4294967296; };

export function decorPatri(ctx) {
  const { THREE, X, Z, meters, yAt, decor, U } = ctx;
  const places = ctx.places;
  const deg = 111 * U;                       // 위도 1도 = deg 단위
  const S = Math.max(1, 0.39 / U);           // 넓은 지도에서는 장식을 크게
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xe6d6b4, roughness: 0.95 });
  const tentMat = new THREE.MeshStandardMaterial({ color: 0x3b2c22, roughness: 1, flatShading: true });
  const tentLight = new THREE.MeshStandardMaterial({ color: 0x6a5240, roughness: 1, flatShading: true });
  const o = new THREE.Object3D();
  const houses = [], tents = [], pens = [];
  Object.entries(places).forEach(([id, p]) => {
    if (p.region || !p.kind) return;
    const r = rng(id);
    if (p.kind === 'city' || p.kind === 'zig') {
      const n = p.rank === 1 ? 50 : 26, R = (p.rank === 1 ? 0.42 : 0.28) * S;
      let made = 0, tries = 0;
      while (made < n && tries < n * 6) {
        tries++;
        const a = r() * Math.PI * 2, rr = Math.sqrt(r()) * R;
        const la = p.lat + Math.sin(a) * rr / deg, lo = p.lon + Math.cos(a) * rr / (deg * ctx.K);
        if (meters(la, lo) < -5) continue;
        const w = (0.045 + r() * 0.05) * S, h = (0.025 + r() * 0.025) * S;
        houses.push({ x: X(lo), y: yAt(la, lo), z: Z(la), w, d: w * (0.7 + r() * 0.5), h, rot: r() * Math.PI });
        made++;
      }
    }
    if (p.kind === 'tent') {
      const n = p.rank === 1 ? 9 : 6, R = 0.3 * S;
      for (let k = 0; k < n; k++) {
        const a = r() * Math.PI * 2, rr = (0.25 + 0.75 * Math.sqrt(r())) * R;
        const la = p.lat + Math.sin(a) * rr / deg, lo = p.lon + Math.cos(a) * rr / (deg * ctx.K);
        const w = (0.09 + r() * 0.05) * S;
        tents.push({ x: X(lo), y: yAt(la, lo), z: Z(la), w, h: w * 0.42, d: w * 0.6, rot: r() * Math.PI, light: r() < 0.3 });
      }
      for (let k = 0; k < 2; k++) {
        const a = r() * Math.PI * 2, rr = 0.42 * R;
        const la = p.lat + Math.sin(a) * rr / deg, lo = p.lon + Math.cos(a) * rr / (deg * ctx.K);
        pens.push({ x: X(lo), y: yAt(la, lo), z: Z(la), r: 0.07 * S });
      }
    }
    if (p.kind === 'zig') {
      // 우르 남무 지구라트 (주전 21세기) — 세 단의 계단식 탑
      const g = new THREE.Group(); g.position.set(X(p.lon), yAt(p.lat, p.lon), Z(p.lat)); decor.add(g);
      const brick = new THREE.MeshStandardMaterial({ color: 0xc9a878, roughness: 0.95 });
      [[0.62, 0.12, 0.42], [0.42, 0.1, 0.28], [0.22, 0.08, 0.16]].reduce((y, [w, h, d]) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w * S, h * S, d * S), brick); m.position.y = (y + h / 2) * S; g.add(m); return y + h;
      }, 0);
      const shrine = new THREE.Mesh(new THREE.BoxGeometry(0.1 * S, 0.07 * S, 0.08 * S), new THREE.MeshStandardMaterial({ color: 0x3f6fa8, roughness: 0.6 }));
      shrine.position.y = 0.335 * S; g.add(shrine);
    }
  });
  if (houses.length) {
    const hm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), wallMat, houses.length);
    houses.forEach((b, i) => { o.position.set(b.x, b.y + b.h / 2, b.z); o.rotation.set(0, b.rot, 0); o.scale.set(b.w, b.h, b.d); o.updateMatrix(); hm.setMatrixAt(i, o.matrix); });
    decor.add(hm);
  }
  if (tents.length) {
    // 염소털 장막: 낮고 넓은 지붕 (세모 기둥)
    const geo = new THREE.CylinderGeometry(0.5, 0.5, 1, 3, 1).rotateZ(Math.PI / 2).rotateY(Math.PI / 2);
    geo.translate(0, 0.25, 0);
    [false, true].forEach((light) => {
      const list = tents.filter((t) => t.light === light); if (!list.length) return;
      const m = new THREE.InstancedMesh(geo, light ? tentLight : tentMat, list.length);
      list.forEach((t, i) => { o.position.set(t.x, t.y, t.z); o.rotation.set(0, t.rot, 0); o.scale.set(t.w, t.h * 2, t.d); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
      decor.add(m);
    });
  }
  if (pens.length) {
    const ring = new THREE.TorusGeometry(1, 0.08, 4, 18).rotateX(Math.PI / 2);
    const m = new THREE.InstancedMesh(ring, new THREE.MeshStandardMaterial({ color: 0x8d7a5c, roughness: 1 }), pens.length);
    pens.forEach((p, i) => { o.position.set(p.x, p.y + 0.01, p.z); o.rotation.set(0, 0, 0); o.scale.setScalar(p.r); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
    decor.add(m);
  }
}
