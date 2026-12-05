/* Greaves Street 3D viewer — 5 Greaves Street, Oldham OL1 1QN: a ten-bedroom HMO with three shared kitchens.
   Geometry comes from window.OH_MODEL, traced from William McCall's proposed plans 06/24/66 (sheet 2 of 3, Rev A, Feb 2025).
   Units: metres. Greaves Street is at +z; the rear yard at -z. */
(function () {
  const M = window.OH_MODEL;
  if (!M) return;
  const LV = M.levels, CX = M.W / 2, CZ = M.D / 2, V = M.lv;
  /* ---------------- geometry helpers ---------------- */
  // planar UVs in metres (world space), so photo textures tile at their real size on any face
  function addUV(g) {
    const p = g.attributes.position.array, n = g.attributes.normal.array, uv = new Float32Array(p.length / 3 * 2);
    for (let i = 0, j = 0; i < p.length; i += 3, j += 2) {
      const ax = Math.abs(n[i]), ay = Math.abs(n[i + 1]), az = Math.abs(n[i + 2]);
      if (ay >= ax && ay >= az) { uv[j] = p[i]; uv[j + 1] = p[i + 2]; }
      else if (ax >= az) { uv[j] = p[i + 2]; uv[j + 1] = p[i + 1]; }
      else { uv[j] = p[i]; uv[j + 1] = p[i + 1]; }
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  }
  function Boxes() { this.p = []; this.n = []; this.i = []; this.v = 0; }
  Boxes.prototype.add = function (x0, y0, z0, x1, y1, z1) {
    if (x1 < x0) [x0, x1] = [x1, x0]; if (y1 < y0) [y0, y1] = [y1, y0]; if (z1 < z0) [z0, z1] = [z1, z0];
    if (x1 - x0 < 1e-4 || y1 - y0 < 1e-4 || z1 - z0 < 1e-4) return;
    x0 -= CX; x1 -= CX; z0 -= CZ; z1 -= CZ;
    const F = [
      [[1, 0, 0], [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]]],
      [[-1, 0, 0], [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]]],
      [[0, 1, 0], [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]]],
      [[0, -1, 0], [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]]],
      [[0, 0, 1], [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]],
      [[0, 0, -1], [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]]]
    ];
    for (const [nn, q] of F) {
      for (const c of q) { this.p.push(c[0], c[1], c[2]); this.n.push(nn[0], nn[1], nn[2]); }
      const v = this.v; this.i.push(v, v + 1, v + 2, v, v + 2, v + 3); this.v += 4;
    }
  };
  Boxes.prototype.rect = function (r, y0, y1) { this.add(r[0], y0, r[1], r[2], y1, r[3]); };
  Boxes.prototype.mesh = function (mat) {
    if (!this.v) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    addUV(g);
    g.setIndex(this.v > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    const m = new THREE.Mesh(g, mat); m.castShadow = false; m.receiveShadow = false; return m;
  };
  // subtract hole rects from a list of rects
  function subtract(rs, holes) {
    let out = rs.slice();
    for (const h of holes) {
      const nx = [];
      for (const r of out) {
        if (r[2] <= h[0] || r[0] >= h[2] || r[3] <= h[1] || r[1] >= h[3]) { nx.push(r); continue; }
        if (r[1] < h[1]) nx.push([r[0], r[1], r[2], h[1]]);
        if (r[3] > h[3]) nx.push([r[0], h[3], r[2], r[3]]);
        const z0 = Math.max(r[1], h[1]), z1 = Math.min(r[3], h[3]);
        if (r[0] < h[0]) nx.push([r[0], z0, h[0], z1]);
        if (r[2] > h[2]) nx.push([h[2], z0, r[2], z1]);
      }
      out = nx;
    }
    return out;
  }

  /* ---------------- materials ---------------- */
  const std = (c, o) => { const m = new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .88, metalness: 0 }, o || {})); m.color.convertSRGBToLinear(); if (m.emissive) m.emissive.convertSRGBToLinear(); return m; };
  function makeMats() {
    const m = {
      render: std('#a3a5a6', { roughness: .92 }), stone: std('#b7ab93', { roughness: .93 }), ashlar: std('#c4b9a2', { roughness: .88 }), granite: std('#a7a9aa', { roughness: .92 }), rubble: std('#8f8e8a', { roughness: .95 }), dressed: std('#b9babb', { roughness: .85 }),
      core: std('#f3f1ed'), part: std('#f7f5f1'), slab: std('#c9c6c0'), voidM: std('#15181c', { roughness: 1 }),
      fascia: std('#3a3f45', { roughness: .6 }), doorGrey: std('#1f2a26', { roughness: .45 }), sill: std('#c4c5c5'), lead: std('#5d6268', { roughness: .5 }),
      slate: std('#4a5056', { roughness: .75 }), chimney: std('#9d9fa0'), pot: std('#a8603f', { roughness: .8 }), iron: std('#16181a', { roughness: .5, metalness: .4 }),
      wood: std('#c8a57c', { roughness: .7 }), woodMuted: std('#d9d6d0'), carpet: std('#9c9187', { roughness: 1 }), carpetMuted: std('#d3d0cb'),
      wetFloor: std('#5b4a3c', { roughness: .6 }), terrazzo: std('#ece6df', { roughness: .45 }), tile: std('#d3dadd', { roughness: .5 }), floorTile: std('#cfcbc4', { roughness: .45 }), lvt: std('#b99c78', { roughness: .65 }),
      glass: std('#a9cbe0', { transparent: true, opacity: .26, roughness: .05, metalness: .1, depthWrite: false }),
      frame: std('#f4f4f2', { roughness: .5 }), unit: std('#eeeeec', { roughness: .4 }), top: std('#2f3338', { roughness: .4 }), black: std('#16191c', { roughness: .3 }),
      steel: std('#c9a55a', { roughness: .3, metalness: .7 }), white: std('#f8f7f4', { roughness: .35 }),
      sofa: std('#5b6670'), linen: std('#f2efea'), throw: std('#8a5a7a'), furnWood: std('#b48a5c', { roughness: .7 }),
      chair: std('#2e3338', { roughness: .6 }), rug: std('#cbc3b6'), stair: std('#bcb6ac'), rail: std('#2a2f34', { roughness: .4, metalness: .4 }),
      paving: std('#a29f98'), kerb: std('#8d8a84'), road: std('#4c5156'), yard: std('#8f8b84'), grass: std('#7f9470'),
      shrub: std('#5f7a52'), shrub2: std('#6d8a5c'), stoneL: std('#9fa09f'), stoneR: std('#a8a7a3'), shop: std('#2d3d4a'), nbWin: std('#3f474f', { roughness: .3 }),
      bulb: new THREE.MeshBasicMaterial({ color: 0xffd9a0 })
    };
    // plain HMO finishes: grey carpet in the bedrooms, tiled en-suites, wood-effect flooring in the shared spaces
    m.carpet = std('#8d8b88', { roughness: 1 }); m.wetFloor = std('#d9d6d0', { roughness: .4 }); m.wetWall = std('#eef0f0', { roughness: .35 });
    m.chrome = std('#c8ccd0', { roughness: .25, metalness: .8 }); m.mirror = std('#dfe6ea', { roughness: .05, emissive: '#9fb0b8', emissiveIntensity: .45 });
    m.headboard = std('#3f4a5c', { roughness: .9 }); m.duvet = std('#f2f1ee', { roughness: .95 }); m.throwC = std('#a9cdbe', { roughness: .95 });
    m.door = std('#f4f2ee', { roughness: .5 }); m.doorBlue = std('#0b1325', { roughness: .45 }); m.ramp = std('#9c958b', { roughness: .9 });
    m.renderDS = std('#a3a5a6', { side: THREE.DoubleSide });
    m.slate.side = THREE.DoubleSide; m.stone.side = THREE.DoubleSide; m.ashlar.side = THREE.DoubleSide; m.part.side = THREE.DoubleSide;
    return m;
  }

  /* ---------------- canvas textures ---------------- */
  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t;
  }
  let TEXBASE = 'img/';
  function photoTex(file, sx, sy, done) {
    const t = new THREE.TextureLoader().load(TEXBASE + file, done);
    t.encoding = THREE.sRGBEncoding; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / sx, 1 / sy); t.anisotropy = 8; return t;
  }
  function plankTex() {   // dark rustic wood-effect planks, as laid in the shower rooms
    const t = canvasTex(512, 512, (g, w, h) => {
      const cols = ['#4b3d31', '#57473a', '#3f342b', '#5e4c3c', '#4f4034', '#463a30'];
      for (let r = 0; r < 4; r++) { let x = -((r * 173) % 400); while (x < w) { const L = 300 + ((x * 7 + r * 31) % 160); g.fillStyle = cols[(r * 5 + Math.abs(x)) % 6]; g.fillRect(x, r * 128, L, 128);
        for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(${k % 3 ? '20,14,10' : '150,130,110'},${.06 + (k % 5) * .02})`; g.fillRect(x + (k * 37) % L, r * 128 + (k * 29) % 128, 20 + (k * 13) % 90, 1 + (k % 3)); }
        g.fillStyle = 'rgba(15,10,8,.6)'; g.fillRect(x, r * 128, 2, 128); x += L; }
        g.fillStyle = 'rgba(15,10,8,.6)'; g.fillRect(0, r * 128, w, 2); }
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 1.6, 1 / .8); return t;
  }
  function signTex(text) {
    return canvasTex(1024, 76, (g, w, h) => {
      g.clearRect(0, 0, w, h); g.fillStyle = '#e9dcc0'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '600 56px Georgia, "Times New Roman", serif'; g.fillText(text.split('').join(String.fromCharCode(8202)), w / 2, h / 2 + 2);
    });
  }
  function panoramaTex() {
    // Oldham's stone terraces and mills, with the Pennine moors beyond
    return canvasTex(4096, 512, (g, w, h) => {
      const sky = g.createLinearGradient(0, 0, 0, 300); sky.addColorStop(0, '#9fb3c3'); sky.addColorStop(1, '#e4e9ec');
      g.fillStyle = sky; g.fillRect(0, 0, w, h);
      g.fillStyle = '#8a97a3'; g.beginPath(); g.moveTo(0, 300); for (let x = 0; x <= w; x += 40) g.lineTo(x, 286 - 16 * Math.sin(x / 260) - 8 * Math.sin(x / 90)); g.lineTo(w, 340); g.lineTo(0, 340); g.fill();
      g.fillStyle = '#7d8f74'; g.fillRect(0, 296, w, 30);
      for (let i = 0; i < 90; i++) {
        const x = (i * 47) % w, bw = 40 + (i * 37) % 60, bh = 30 + (i * 53) % 80;
        g.fillStyle = ['#a99f8c', '#9b927f', '#8d8574'][i % 3]; g.fillRect(x, 340 - bh, bw, bh + 200);
        g.fillStyle = '#5d676f'; for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) g.fillRect(x + 6 + k * (bw / 3.4), 350 - bh + r * 24, 8, 13);
        if (i % 17 === 3) { g.fillStyle = '#7f7a74'; g.beginPath(); g.moveTo(x + bw / 2 - 6, 340 - bh); g.lineTo(x + bw / 2, 270 - bh); g.lineTo(x + bw / 2 + 6, 340 - bh); g.fill(); }
      }
      g.fillStyle = '#7d858b'; g.fillRect(0, 470, w, 42);
    });
  }
  /* ---------------- polygon prisms (walls traced from the drawings are not axis-aligned) ---------------- */
  function Prisms() { this.p = []; this.n = []; }
  Prisms.prototype.tri = function (a, b, c, n) {
    // a,b,c: [x,y,z] in plan metres; n: outward normal; winding fixed to match n
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
    if (!n) { const l = Math.hypot(cx, cy, cz) || 1; n = [cx / l, cy / l, cz / l]; }
    if (cx * n[0] + cy * n[1] + cz * n[2] < 0) { const t = b; b = c; c = t; }
    for (const q of [a, b, c]) { this.p.push(q[0] - CX, q[1], q[2] - CZ); this.n.push(n[0], n[1], n[2]); }
  };
  Prisms.prototype.poly = function (ring, holes, y0, y1) {
    if (!ring || ring.length < 3 || y1 - y0 < 1e-4) return;
    const V2 = p => new THREE.Vector2(p[0], p[1]);
    let C = ring.map(V2); if (THREE.ShapeUtils.isClockWise(C)) C.reverse();
    const Hs = (holes || []).filter(h => h.length > 2).map(h => { const a = h.map(V2); if (!THREE.ShapeUtils.isClockWise(a)) a.reverse(); return a; });
    const all = C.concat(...Hs), tris = THREE.ShapeUtils.triangulateShape(C, Hs);
    for (const t of tris) {
      const [a, b, c] = t.map(i => all[i]);
      this.tri([a.x, y1, a.y], [b.x, y1, b.y], [c.x, y1, c.y], [0, 1, 0]);
      this.tri([a.x, y0, a.y], [b.x, y0, b.y], [c.x, y0, c.y], [0, -1, 0]);
    }
    const loops = [C].concat(Hs), test = [ring].concat(holes || []);
    for (const lp of loops) for (let i = 0; i < lp.length; i++) {
      const p = lp[i], q = lp[(i + 1) % lp.length], dx = q.x - p.x, dz = q.y - p.y, l = Math.hypot(dx, dz); if (l < 1e-5) continue;
      let n = [dz / l, 0, -dx / l];
      const mx = (p.x + q.x) / 2 + n[0] * .004, mz = (p.y + q.y) / 2 + n[2] * .004;
      if (inPoly(mx, mz, ring, holes)) n = [-n[0], 0, -n[2]];
      this.tri([p.x, y0, p.y], [q.x, y0, q.y], [q.x, y1, q.y], n); this.tri([p.x, y0, p.y], [q.x, y1, q.y], [p.x, y1, p.y], n);
    }
  };
  Prisms.prototype.face = function (pts, flipUp) {   // planar convex 3D polygon [[x,y,z]…], normal points up (or out)
    for (let i = 1; i < pts.length - 1; i++) {
      const a = pts[0], b = pts[i], c = pts[i + 1];
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      let n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; const l = Math.hypot(...n) || 1; n = n.map(v => v / l);
      if ((flipUp !== false) && n[1] < 0) n = n.map(v => -v);
      this.tri(a, b, c, n);
    }
  };
  Prisms.prototype.quadBox = function (p0, p1, th, y0, y1, off) {   // box along segment p0→p1 with thickness th, offset sideways by off
    const dx = p1[0] - p0[0], dz = p1[1] - p0[1], l = Math.hypot(dx, dz); if (l < 1e-4) return;
    const nx = -dz / l, nz = dx / l, o = off || 0, h = th / 2;
    const q = [[p0[0] + nx * (o - h), p0[1] + nz * (o - h)], [p1[0] + nx * (o - h), p1[1] + nz * (o - h)], [p1[0] + nx * (o + h), p1[1] + nz * (o + h)], [p0[0] + nx * (o + h), p0[1] + nz * (o + h)]];
    this.poly(q, [], y0, y1);
  };
  Prisms.prototype.mesh = function (mat) {
    if (!this.p.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    addUV(g); return new THREE.Mesh(g, mat);
  };
  function inPoly(x, z, ring, holes) {
    const inside = r => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, zi] = r[i], [xj, zj] = r[j]; if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi) + xi)) c = !c; } return c; };
    if (!inside(ring)) return false; for (const h of holes || []) if (inside(h)) return false; return true;
  }
  const lerp2 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const centroid = r => r.reduce((s, p) => [s[0] + p[0] / r.length, s[1] + p[1] / r.length], [0, 0]);
  function distToFoot(x, z) {
    const F = M.foot; let d = 1e9;
    for (let i = 0; i < F.length; i++) { const a = F[i], b = F[(i + 1) % F.length], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))); d = Math.min(d, Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz)); }
    return d;
  }


  /* ---------------- the house ---------------- */
  const W = M.W, D = M.D;
  const add = (P, k) => P[k] || (P[k] = new Prisms());
  const rect = (pr, r, y0, y1) => pr.poly([[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]], [], y0, y1);
  const meshAll = (P, mats, g) => { for (const k in P) { const m = P[k].mesh(mats[k]); if (m) { m.userData.kind = k; g.add(m); } } };
  const roofF = z => V.EAVES_F + (V.FRONT_Z - z) * (V.RIDGE - V.EAVES_F) / (V.FRONT_Z - V.RIDGE_Z);
  const roofR = z => V.EAVES_R + (z - .88) * (V.RIDGE - V.EAVES_R) / (V.RIDGE_Z - .88);
  const BANDS = [[0, V.F1], [V.F1, V.F2], [V.F2, 99]];
  const bandOf = y => y < V.F1 - .01 ? 0 : y < V.F2 - .01 ? 1 : 2;

  // multi-pane casements, as on the elevations: white frame, mullions about 0.45 m apart and a transom
  function glazing(P, g, inner) {
    const t = .05, c = g.c, along = g.ax === 'x', R2 = (a0, a1, c0, c1) => along ? [a0, c0, a1, c1] : [c0, a0, c1, a1];
    if (g.k === 'door') {
      const mid = (g.a + g.b) / 2;
      rect(add(P, 'doorBlue'), R2(g.a + .06, mid - .01, c - .03, c + .03), g.y0, g.y1 - .06); rect(add(P, 'doorBlue'), R2(mid + .01, g.b - .06, c - .03, c + .03), g.y0, g.y1 - .06);
      rect(add(P, 'frame'), R2(g.a, g.b, c - .05, c + .05), g.y1 - .06, g.y1);
      rect(add(P, 'steel'), R2(mid - .08, mid - .05, c + .03, c + .06), g.y0 + .95, g.y0 + 1.35); rect(add(P, 'steel'), R2(mid + .05, mid + .08, c + .03, c + .06), g.y0 + .95, g.y0 + 1.35);
      return;
    }
    rect(add(P, 'glass'), R2(g.a + .04, g.b - .04, c - .008, c + .008), g.y0 + .04, g.y1 - .04);
    const fr = (r, y0, y1) => rect(add(P, 'frame'), r, y0, y1);
    fr(R2(g.a, g.b, c - t, c + t), g.y0, g.y0 + .06); fr(R2(g.a, g.b, c - t, c + t), g.y1 - .06, g.y1);
    fr(R2(g.a, g.a + .06, c - t, c + t), g.y0, g.y1); fr(R2(g.b - .06, g.b, c - t, c + t), g.y0, g.y1);
    const n = Math.max(1, Math.round((g.b - g.a) / .48));
    for (let i = 1; i < n; i++) { const x = g.a + (g.b - g.a) * i / n; fr(R2(x - .025, x + .025, c - t, c + t), g.y0, g.y1); }
    if (g.y1 - g.y0 > 1.1) { const yt = g.y0 + (g.y1 - g.y0) * .62; fr(R2(g.a, g.b, c - t, c + t), yt - .03, yt + .03); }
    // stone sill outside
    const out = along ? (c > D / 2 ? 1 : -1) : (c > W / 2 ? 1 : -1);
    rect(add(P, 'ashlar'), along ? [g.a - .08, Math.min(c, c + out * .3), g.b + .08, Math.max(c, c + out * .3)] : [Math.min(c, c + out * .3), g.a - .08, Math.max(c, c + out * .3), g.b + .08], g.y0 - .08, g.y0);
  }

  /* exterior walls by storey band (so a floor can be cut open), with the canted rear bay */
  function buildShell(mats, band) {
    const g = new THREE.Group(), P = {}, [y0, y1] = BANDS[band];
    M.walls.forEach(w => { if (bandOf(w.y0 + .01) === band) rect(add(P, w.m), w.r, w.y0, w.y1); });
    M.glaz.forEach(q => { if (bandOf(q.y0 + .05) === band) glazing(P, q); });
    // quoins and plinth
    if (band < 2) {
      const top = band === 0 ? V.F1 : V.EAVES_F;
      [[.06, .36], [11.64, 11.94]].forEach(([a, b]) => { for (let y = y0; y < top - .1; y += .6) rect(add(P, 'ashlar'), [a - .03, M.D - .32, b + .03, M.D + .02], y, Math.min(top, y + .3)); });
      if (band === 0) rect(add(P, 'ashlar'), [.03, M.D - .5, W - .03, M.D + .04], 0, .3);
      if (band === 1) rect(add(P, 'ashlar'), [-.05, M.D - .45, W + .05, M.D + .12], V.EAVES_F - .2, V.EAVES_F);   // eaves cornice
    }
    // rear bay (Bedrooms 3 and 7): canted sides with narrow lights, wide window to the yard
    if (band < 2) {
      const B = M.bay, o = B.o, yy0 = band === 0 ? 0 : V.F1, yy1 = band === 0 ? V.F1 : V.F2, s = B.sill[band], h = B.head[band];
      const pr = add(P, 'stone');
      [[o[0], o[1]], [o[2], o[3]]].forEach(([p0, p1]) => {   // canted sides
        const L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), f = t => [p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t];
        const a = .3 / L, b = 1 - .3 / L;
        pr.quadBox(p0, f(a), .28, yy0, yy1, -.14); pr.quadBox(f(b), p1, .28, yy0, yy1, -.14);
        pr.quadBox(f(a), f(b), .28, yy0, s, -.14); pr.quadBox(f(a), f(b), .28, h, yy1, -.14);
        add(P, 'glass').quadBox(f(a), f(b), .02, s, h, -.14); add(P, 'frame').quadBox(f(a), f(b), .08, s, s + .06, -.14); add(P, 'frame').quadBox(f(a), f(b), .08, h - .06, h, -.14);
      });
      const [wa, wb] = B.win[0], zf = [.26, .56];
      rect(pr, [o[1][0], zf[0], wa, zf[1]], yy0, yy1); rect(pr, [wb, zf[0], o[2][0], zf[1]], yy0, yy1);
      rect(pr, [wa, zf[0], wb, zf[1]], yy0, s); rect(pr, [wa, zf[0], wb, zf[1]], h, yy1);
      glazing(P, { a: wa, b: wb, c: .41, ax: 'x', y0: s, y1: h, k: 'win' });
      if (band === 1) { const top = new Prisms(); top.poly([[4.45, .9], [5.15, .2], [7.21, .2], [8.1, .9]], [], V.F2 - .05, V.F2 + .12); meshAll({ lead: top }, mats, g); }
    }
    meshAll(P, mats, g); g.userData.band = band; return g;
  }

  /* slate roof: front and rear slopes between stone gables, dormers, the rear stair box and two chimney stacks */
  function buildRoof(mats) {
    const g = new THREE.Group(), s = new Prisms(), st = new Prisms(), ash = new Prisms(), lead = new Prisms(), P = {};
    const zr = V.RIDGE_Z, x0 = -.12, x1 = W + .12, ov = .3, eF = V.EAVES_F - ov * (V.RIDGE - V.EAVES_F) / (V.FRONT_Z - zr), eR = V.EAVES_R - ov * (V.RIDGE - V.EAVES_R) / (zr - .88);
    // the slopes, cut open where the dormers and the rear stair box stand
    const kF = (V.RIDGE - V.EAVES_F) / (V.FRONT_Z - zr), kR = (V.RIDGE - V.EAVES_R) / (zr - .88);
    const zOfF = yy => V.FRONT_Z - (yy - V.EAVES_F) / kF, zOfR = yy => .88 + (yy - V.EAVES_R) / kR;
    const holes = { f: [], r: [] };
    (LV[2].dormers || []).forEach(d => { const f = d.f === 'f', ey = f ? 9.65 : 9.6; holes[d.f].push([d.x0 - .15, d.x1 + .15, f ? d.z + .12 : d.z - .12, f ? zOfF(ey) : zOfR(ey)]); });
    holes.r.push([9.0, x1, .88 - ov, zOfR(9.4)]);
    const slopeF = (a, b, zA, zB) => s.face([[a, roofF(zA) - (zA > V.FRONT_Z ? 0 : 0), zA], [b, roofF(zA), zA], [b, roofF(zB), zB], [a, roofF(zB), zB]]);
    const slopeR = (a, b, zA, zB) => s.face([[a, roofR(zA), zA], [b, roofR(zA), zA], [b, roofR(zB), zB], [a, roofR(zB), zB]]);
    const sweep = (list, fn, zLo, zHi) => {
      const xs = [x0, x1]; list.forEach(h => xs.push(h[0], h[1])); xs.sort((p, q) => p - q);
      for (let i = 0; i < xs.length - 1; i++) {
        const a = xs[i], b = xs[i + 1]; if (b - a < 1e-3) continue; const m = (a + b) / 2, h = list.find(q => m > q[0] && m < q[1]);
        if (!h) fn(a, b, zLo, zHi); else { const [p, q] = [Math.min(h[2], h[3]), Math.max(h[2], h[3])]; if (p > zLo) fn(a, b, zLo, p); if (q < zHi) fn(a, b, q, zHi); }
      }
    };
    sweep(holes.f, slopeF, zr, V.FRONT_Z + ov);
    sweep(holes.r, slopeR, .88 - ov, zr);
    // gables: stone triangles on both side walls, with a coped verge
    M.gables.forEach(({ x0: a, x1: b }) => {
      [a, b].forEach(x => st.face([[x, V.EAVES_R, .88], [x, V.EAVES_F, V.FRONT_Z], [x, V.RIDGE, zr]], false));
      st.face([[a, V.EAVES_F, V.FRONT_Z], [b, V.EAVES_F, V.FRONT_Z], [b, V.RIDGE, zr], [a, V.RIDGE, zr]]);
      st.face([[a, V.RIDGE, zr], [b, V.RIDGE, zr], [b, V.EAVES_R, .88], [a, V.EAVES_R, .88]]);
    });
    // dormers: gabled, set in the slopes (three to Greaves Street, two to the rear)
    (LV[2].dormers || []).forEach(d => {
      const front = d.f === 'f', z = d.z, a = d.x0 - .15, b = d.x1 + .15, eaveY = front ? 9.65 : 9.6, apex = eaveY + (b - a) * .3;
      const zFace = front ? z + .12 : z - .12, zBack = front ? V.FRONT_Z - (eaveY - V.EAVES_F) / ((V.RIDGE - V.EAVES_F) / (V.FRONT_Z - zr)) : .88 + (eaveY - V.EAVES_R) / ((V.RIDGE - V.EAVES_R) / (zr - .88));
      const yRoof = front ? roofF(zFace) : roofR(zFace);
      // face with the window
      const wy0 = yRoof + .25, wy1 = eaveY - .12;
      rect(ash, [a, Math.min(z, zFace), d.x0, Math.max(z, zFace)], yRoof - .05, eaveY); rect(ash, [d.x1, Math.min(z, zFace), b, Math.max(z, zFace)], yRoof - .05, eaveY);
      rect(ash, [d.x0, Math.min(z, zFace), d.x1, Math.max(z, zFace)], yRoof - .05, wy0); rect(ash, [d.x0, Math.min(z, zFace), d.x1, Math.max(z, zFace)], wy1, eaveY);
      glazing(P, { a: d.x0, b: d.x1, c: (z + zFace) / 2, ax: 'x', y0: wy0, y1: wy1, k: 'win' });
      // gable over the window and the cheeks back to the main slope
      ash.face([[a, eaveY, zFace], [b, eaveY, zFace], [(a + b) / 2, apex, zFace]], false);
      [a, b].forEach(x => ash.face([[x, yRoof, zFace], [x, eaveY, zFace], [x, eaveY, zBack]], false));
      const xm = (a + b) / 2, zf2 = front ? zFace + .25 : zFace - .25;
      s.face([[a - .1, eaveY - .05, zf2], [xm, apex + .05, zf2], [xm, apex + .05, zBack], [a - .1, eaveY - .05, zBack]]);
      s.face([[xm, apex + .05, zf2], [b + .1, eaveY - .05, zf2], [b + .1, eaveY - .05, zBack], [xm, apex + .05, zBack]]);
    });
    // flat-roofed stair box at the rear right, glazed at second-floor level
    const sb = [9.0, .88, W - .06, 3.8], top = 9.4;
    rect(st, [sb[0], sb[1], sb[0] + .25, sb[3]], V.F2, top); rect(st, [sb[2] - .26, sb[1], sb[2], sb[3]], V.F2, top);
    rect(lead, [sb[0] - .05, sb[1] - .1, sb[2] + .05, sb[3] + .05], top, top + .15);
    // chimney stacks: on the left gable and towards the rear right
    const ch = new Prisms(); rect(ch, [0, 5.85, .62, 6.75], V.RIDGE - 1.5, 12.25); rect(ch, [-.04, 5.81, .66, 6.79], 12.15, 12.3);
    rect(ch, [8.4, 5.95, 9.6, 6.65], V.RIDGE - 1, 12.1); rect(ch, [8.36, 5.91, 9.64, 6.69], 12.0, 12.15);
    // gutters and the ridge tile
    const gu = new Prisms(); rect(gu, [-.1, V.FRONT_Z + .22, W + .1, V.FRONT_Z + .34], V.EAVES_F - .3, V.EAVES_F - .15); rect(gu, [-.1, .55, W + .1, .67], V.EAVES_R - .3, V.EAVES_R - .15);
    const rc = new Prisms(); rc.quadBox([-.1, zr], [W + .1, zr], .2, V.RIDGE - .04, V.RIDGE + .08, 0);
    [[s, mats.slate], [st, mats.stone], [ash, mats.ashlar], [lead, mats.lead], [ch, mats.stone], [gu, mats.iron], [rc, mats.fascia]].forEach(([q, m]) => { const me = q.mesh(m); if (me) g.add(me); });
    meshAll(P, mats, g);
    const pg = new THREE.CylinderGeometry(.11, .13, .45, 12);
    [[.31, 6.1], [.31, 6.5], [8.8, 6.3], [9.2, 6.3]].forEach(([x, z]) => { const pt = new THREE.Mesh(pg, mats.pot); pt.position.set(x - CX, (x < 1 ? 12.3 : 12.15) + .22, z - CZ); g.add(pt); });
    return g;
  }

  /* one floor inside: partitions, floors, fittings, kitchens, furniture */
  function buildLevel(L, mats, opt) {
    opt = opt || {};
    const lv = LV[L], y = lv.y, grp = new THREE.Group(); grp.userData.level = L;
    const P = {}, p = k => add(P, k), B = {}, b = k => (B[k] = B[k] || new Boxes());
    // floor slab over the whole plan, open over the stair
    const slab = new Prisms(), hole = L > 0 ? [[9.22, 1.16], [11.68, 1.16], [11.68, 4.05], [9.22, 4.05]] : null;
    slab.poly([[.36, 1.16], [11.68, 1.16], [11.68, 11.85], [.36, 11.85]], hole ? [hole] : [], y - .3, y);
    if (L > 0) slab.poly([[4.81, 1.03], [5.3, .56], [7.24, .56], [7.67, .96], [8.0, 1.16], [4.55, 1.16]], [], y - .3, y);
    meshAll({ slab }, mats, grp);
    // partitions (stepped down under the sloping ceilings on the second floor)
    const ceilAt = z => L < 2 ? lv.ceil : Math.min(lv.ceil, roofF(z) - .25 - y, roofR(z) - .25 - y);
    lv.part.forEach(w => {
      const xs = w.o.map(q => q[0]), zs = w.o.map(q => q[1]), r = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
      if (L < 2) { rect(p('part'), r, y, y + lv.ceil); return; }
      for (let z = r[1]; z < r[3] - 1e-6; z += .25) { const z2 = Math.min(r[3], z + .25); rect(p('part'), [r[0], z, r[2], z2], y, y + Math.max(.3, Math.min(ceilAt(z), ceilAt(z2)))); }
    });
    (lv.diag || []).forEach(([a, c]) => p('part').quadBox(a, c, .1, y, y + lv.ceil, 0));
    // plaster on the inside of the stone walls, piece by piece so the window openings stay open
    M.walls.forEach(w => {
      const y0 = Math.max(w.y0, y), y1 = Math.min(w.y1, y + (L < 2 ? lv.ceil : 2.7)), r = w.r; if (y1 - y0 < .02) return;
      const q = r[1] <= 11.86 && r[3] > 11.86 ? [r[0], r[1] - .015, r[2], r[1]] : r[3] >= 1.15 && r[1] < 1.15 ? [r[0], r[3], r[2], r[3] + .015] : r[2] >= .35 && r[0] < .35 ? [r[2], r[1], r[2] + .015, r[3]] : r[0] <= 11.69 && r[2] > 11.69 ? [r[0] - .015, r[1], r[0], r[3]] : null;
      if (!q) return;
      const c = [Math.max(q[0], .36), Math.max(q[1], 1.15), Math.min(q[2], 11.68), Math.min(q[3], 11.86)]; if (c[2] - c[0] < .005 || c[3] - c[1] < .005) return;
      rect(p('part'), c, y0, y1);
    });
    // floors: carpet in the bedrooms (pickable), tiles in en-suites and kitchens, wood-effect in the shared spaces
    const focus = opt.focusFlat || 0, fg = new THREE.Group(); fg.userData.floors = true;
    for (const n in lv.unitFloor) {
      const fp = new Prisms(); lv.unitFloor[n].forEach(s => fp.poly(s.o, s.h, y + .001, y + .016));
      const m = fp.mesh(focus && +n !== focus ? mats.carpetMuted : mats.carpet); if (m) { m.userData.flat = +n; m.userData.level = L; m.userData.baseMat = m.material; fg.add(m); }
      const wp = new Prisms(); (lv.wet[n] || []).forEach(r => rect(wp, r, y + .016, y + .022));
      const wm = wp.mesh(mats.wetFloor); if (wm) fg.add(wm);
    }
    grp.add(fg); grp.userData.floorGroup = fg;
    lv.common.forEach(s => p('lvt').poly(s.o, s.h, y + .001, y + .012));
    (lv.tileFloor || []).forEach(r => rect(p('floorTile'), r, y + .012, y + .018));
    if (opt.detail !== false) {
      for (const n in lv.wet) lv.wet[n].forEach(r => {   // tiled walls in the en-suites, to 1.2 m
        const t = .015; [[r[0], r[1], r[2], r[1] + t], [r[0], r[3] - t, r[2], r[3]], [r[0], r[1], r[0] + t, r[3]], [r[2] - t, r[1], r[2], r[3]]].forEach(q => rect(p('wetWall'), q, y + .02, y + 1.2));
      });
      lv.fix.forEach(f => { const [x0, z0, x1, z1] = f.b; fixture({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, r: f.r, t: f.t }, y, b, lv.ceil); });
      (lv.hob || []).forEach(r => b('black').rect([r[0] + .03, r[1] + .03, r[2] - .03, r[3] - .03], y + .9, y + .912));
      (lv.sinks || []).forEach(([x, z]) => b('steel').rect([x - .25, z - .2, x + .25, z + .2], y + .9, y + .908));
      lv.kit.forEach(k => {
        const r = k.b; b('unit').rect(r, y, y + .86); b('top').rect([r[0] - .01, r[1] - .01, r[2] + .01, r[3] + .01], y + .86, y + .9);
        const back = .35, wu = k.side === 'n' ? [r[0], r[1], r[2], r[1] + back] : k.side === 's' ? [r[0], r[3] - back, r[2], r[3]] : k.side === 'e' ? [r[2] - back, r[1], r[2], r[3]] : k.side === 'w' ? [r[0], r[1], r[0] + back, r[3]] : null;
        if (wu && L < 2) b('unit').rect(wu, y + 1.45, y + 2.15);
      });
      lv.tall.forEach(r => b('unit').rect(r, y, y + Math.min(2.1, ceilAt((r[1] + r[3]) / 2) - .05)));
      lv.furn.forEach(f => furniture(f, y, b));
    }
    meshAll(P, mats, grp);
    for (const k in B) { const m = B[k].mesh(mats[k]); if (m) { m.userData.kind = k; grp.add(m); } }
    return grp;
  }

  /* dog-leg stair in the rear right hall: up the right-hand flight to a half landing at the back, then forward */
  function buildStair(mats, maxY) {
    const g = new THREE.Group(), st = new Boxes(), rl = new Boxes(), [sx0, sz0, sx1] = M.stair, xa = 10.65, xb = 10.24;
    const flight = (x0, x1, ya, yb, za, zb, n) => { for (let k = 0; k < n; k++) { const t = ya + (k + 1) * (yb - ya) / n, z = za + (zb - za) * k / n, z2 = za + (zb - za) * (k + 1) / n; st.add(x0, t - .3, Math.min(z, z2), x1, t, Math.max(z, z2)); } };
    [[V.G, V.F1], [V.F1, V.F2]].forEach(([y0, y1]) => {
      if (y0 >= maxY) return;
      const mid = (y0 + y1) / 2;
      flight(xa, sx1, y0, Math.min(mid, maxY), 5.0, 2.25, 10);
      if (mid <= maxY) { st.add(sx0, mid - .25, sz0, sx1, mid, 2.25); flight(sx0, xb, mid, Math.min(y1, maxY), 2.25, 4.05, 9); }
      rl.add(xb + .15, y0, 2.25, xa - .15, y1 + .95 > maxY ? maxY : y1 + .95, 4.05);
    });
    const m = st.mesh(mats.stair); if (m) g.add(m); const r = rl.mesh(mats.part); if (r) g.add(r);
    return g;
  }

  /* Greaves Street in front, the rear yard with the access ramp, and (on request) the neighbouring houses */
  function buildSite(mats) {
    const g = new THREE.Group(), P = {}, X0 = -16, X1 = W + 16, F = M.D;
    rect(add(P, 'paving'), [X0, F, X1, F + 2.2], -.1, 0);
    rect(add(P, 'kerb'), [X0, F + 2.2, X1, F + 2.35], -.22, -.02);
    rect(add(P, 'road'), [X0, F + 2.35, X1, F + 9.5], -.26, -.1);
    rect(add(P, 'paving'), [X0, F + 9.5, X1, F + 11.5], -.1, 0);
    // front steps to the double door
    rect(add(P, 'ashlar'), [4.95, F, 7.1, F + .35], 0, V.G); rect(add(P, 'ashlar'), [4.95, F + .35, 7.1, F + .7], 0, V.G / 2);
    // side passages and the rear yard
    rect(add(P, 'yard'), [X0 + 10, -9, X1 - 10, F], -.12, 0);
    rect(add(P, 'grass'), [-.5, -9, 8.5, -2.5], -.12, .02);
    // ramp up to the rear door, with a rail
    const ramp = add(P, 'ramp'); for (let k = 0; k < 10; k++) rect(ramp, [10.4, -2.8 + k * .3, 11.8, -2.5 + k * .3], 0, V.G * (k + 1) / 10);
    rect(ramp, [10.4, .2, 11.8, .88], 0, V.G);
    // boundary walls
    rect(add(P, 'stone'), [-.6, -9.2, W + .6, -9], 0, 1.6); rect(add(P, 'stone'), [-.6, -9.2, -.4, F], 0, 1.2); rect(add(P, 'stone'), [W + .4, -9.2, W + .6, F], 0, 1.2);
    meshAll(P, mats, g);
    const rl = new Boxes(); rl.add(10.32, V.G + .9, -2.8, 10.38, V.G + .95, .88); for (let z = -2.8; z < .88; z += 1.2) rl.add(10.32, 0, z, 10.38, V.G + .95, z + .05); g.add(rl.mesh(mats.iron));
    // neighbouring stone houses, hidden until asked for
    const nb = new Prisms(), nw = new Boxes(); g.userData.nb = [];
    [[-12.5, -1.4], [W + 1.4, W + 12.5]].forEach(([a, b]) => {
      nb.poly([[a, .5], [b, .5], [b, F - .3], [a, F - .3]], [], 0, 6.6);
      nb.face([[a, 6.6, F - .1], [b, 6.6, F - .1], [b, 10.4, (F + .5) / 2], [a, 10.4, (F + .5) / 2]]);
      nb.face([[a, 10.4, (F + .5) / 2], [b, 10.4, (F + .5) / 2], [b, 6.6, .3], [a, 6.6, .3]]);
      [.9, 4.2].forEach(yy => { for (let x = a + 1.2; x < b - 1.2; x += 2.6) nw.add(x, yy, F - .32, x + 1.3, yy + 1.7, F - .26); });
    });
    const nm = nb.mesh(mats.stoneL), wm = nw.mesh(mats.nbWin); [nm, wm].forEach(m => { if (m) { g.add(m); g.userData.nb.push(m); } });
    // street lamp
    const lamp = new Boxes(); lamp.add(-2.2, 0, F + 1.9, -2.08, 6.0, F + 2.02); lamp.add(-2.2, 5.9, F + 1.2, -2.08, 6.02, F + 2.02); g.add(lamp.mesh(mats.iron));
    return g;
  }
  // r: side of the nearest wall (0:-z, 1:+x, 2:+z, 3:-x)
  function sideRect(f, depth, from) { // strip of given depth along the wall side of f's bbox
    const x0 = f.x - f.w / 2, x1 = f.x + f.w / 2, z0 = f.z - f.d / 2, z1 = f.z + f.d / 2;
    from = from || 0;
    if (f.r === 0) return [x0, z0 + from, x1, z0 + from + depth];
    if (f.r === 2) return [x0, z1 - from - depth, x1, z1 - from];
    if (f.r === 1) return [x1 - from - depth, z0, x1 - from, z1];
    return [x0 + from, z0, x0 + from + depth, z1];
  }
  const bbox = f => [f.x - f.w / 2, f.z - f.d / 2, f.x + f.w / 2, f.z + f.d / 2];
  // local frame against the wall a piece stands on: u runs along the wall (centred), d runs out from the wall
  function wallFrame(f, off) {
    off = off || 0;
    const R = bbox(f), along = f.r === 0 || f.r === 2, cu = along ? f.x : f.z;
    const len = along ? f.d : f.w, wid = along ? f.w : f.d;
    const loc = (u0, u1, d0, d1) => {
      d0 += off; d1 += off;
      if (f.r === 0) return [cu + u0, R[1] + d0, cu + u1, R[1] + d1];
      if (f.r === 2) return [cu + u0, R[3] - d1, cu + u1, R[3] - d0];
      if (f.r === 1) return [R[2] - d1, cu + u0, R[2] - d0, cu + u1];
      return [R[0] + d0, cu + u0, R[0] + d1, cu + u1];
    };
    return { loc, len, wid };
  }
  /* en-suite and bathroom fittings: shower tray with a glass screen, close-coupled WC, vanity basin with mirror, bath */
  function fixture(f, y, b, ceil) {
    const R = bbox(f), F = wallFrame(f, .01);
    if (f.t === 'shower') {
      b('white').rect(R, y, y + .06);
      const opp = { 0: 2, 2: 0, 1: 3, 3: 1 }[f.r], s = sideRect(Object.assign({}, f, { r: opp }), .012, .0);
      b('glass').rect(s, y + .06, y + 2.0); b('chrome').rect(s, y + 1.98, y + 2.01);
      b('chrome').rect(F.loc(-.012, .012, 0, .3), y + 2.0, y + 2.02); b('chrome').rect(F.loc(-.11, .11, .2, .42), y + 1.98, y + 2.0);
      b('chrome').rect(F.loc(-.06, .06, 0, .03), y + 1.05, y + 1.2);
    } else if (f.t === 'wc') {
      b('white').rect(F.loc(-.18, .18, 0, .2), y, y + .8); b('white').rect(F.loc(-.19, .19, .15, .66), y, y + .42);
      b('white').rect(F.loc(-.19, .19, .15, .64), y + .42, y + .45);
    } else if (f.t === 'basin') {
      const W2 = Math.max(.22, F.wid / 2), D = Math.min(.42, F.len + .05);
      b('white').rect(F.loc(-W2, W2, 0, D), y + .45, y + .85); b('white').rect(F.loc(-W2, W2, 0, D + .02), y + .85, y + .88);
      b('chrome').rect(F.loc(-.015, .015, .04, .14), y + .88, y + 1.05);
      b('mirror').rect(F.loc(-W2 + .03, W2 - .03, 0, .02), y + 1.15, y + 1.8);
    } else if (f.t === 'bath') {
      b('white').rect(R, y, y + .55); b('wetFloor').rect([R[0] + .08, R[1] + .08, R[2] - .08, R[3] - .08], y + .55, y + .552);
      b('chrome').rect(F.loc(-.02, .02, 0, .12), y + .8, y + .9);
    }
  }
  function furniture(f, y, b) {
    const R = bbox(f), t = f.t;
    if (t === 'bed2' || t === 'bed1') {   // upholstered double bed: indigo headboard, white bedding, celadon throw
      const F = wallFrame(f), U = F.wid / 2, Lg = F.len;
      b('headboard').rect(F.loc(-U, U, .02, Lg), y + .05, y + .36); b('duvet').rect(F.loc(-U + .03, U - .03, .08, Lg - .02), y + .36, y + .58);
      b('headboard').rect(F.loc(-U - .03, U + .03, 0, .08), y, y + 1.15);
      b('duvet').rect(F.loc(-U + .12, -.04, .14, .5), y + .58, y + .7); b('duvet').rect(F.loc(.04, U - .12, .14, .5), y + .58, y + .7);
      b('throwC').rect(F.loc(-U + .01, U - .01, Lg - .55, Lg - .02), y + .58, y + .6);
    } else if (t === 'bedside') {
      /* none in the finished bedrooms */
    } else if (t === 'sofa') {
      b('sofa').rect(R, y + .1, y + .44); b('sofa').rect(sideRect(f, .22), y + .44, y + .82);
      const across = f.r === 0 || f.r === 2;
      if (across) { b('sofa').rect([R[0], R[1], R[0] + .18, R[3]], y + .44, y + .62); b('sofa').rect([R[2] - .18, R[1], R[2], R[3]], y + .44, y + .62); }
      else { b('sofa').rect([R[0], R[1], R[2], R[1] + .18], y + .44, y + .62); b('sofa').rect([R[0], R[3] - .18, R[2], R[3]], y + .44, y + .62); }
    } else if (t === 'sofaL') {
      const dpt = .9, c = f.corner || 0;   // filled quadrant: 0 TL,1 TR,2 BR,3 BL
      const top = c === 0 || c === 1, left = c === 0 || c === 3;
      const a = top ? [R[0], R[1], R[2], R[1] + dpt] : [R[0], R[3] - dpt, R[2], R[3]];
      const s = left ? [R[0], R[1], R[0] + dpt, R[3]] : [R[2] - dpt, R[1], R[2], R[3]];
      [a, s].forEach(r => b('sofa').rect(r, y + .1, y + .44));
      b('sofa').rect(top ? [R[0], R[1], R[2], R[1] + .22] : [R[0], R[3] - .22, R[2], R[3]], y + .44, y + .82);
      b('sofa').rect(left ? [R[0], R[1], R[0] + .22, R[3]] : [R[2] - .22, R[1], R[2], R[3]], y + .44, y + .82);
    } else if (t === 'coffee') {
      b('furnWood').rect(R, y + .32, y + .4); b('furnWood').rect([R[0] + .05, R[1] + .05, R[2] - .05, R[3] - .05], y, y + .32);
      b('rug').rect([R[0] - .6, R[1] - .6, R[2] + .6, R[3] + .6], y + .014, y + .022);
    } else if (t === 'unit') {
      b('furnWood').rect(R, y, y + .5);
      const tv = sideRect(f, .05, .12); const along = f.r === 0 || f.r === 2;
      const c = along ? [(R[0] + R[2]) / 2 - .55, tv[1], (R[0] + R[2]) / 2 + .55, tv[3]] : [tv[0], (R[1] + R[3]) / 2 - .55, tv[2], (R[1] + R[3]) / 2 + .55];
      b('black').rect(c, y + .62, y + 1.25);
    } else if (t === 'desk') {
      b('furnWood').rect(R, y + .72, y + .76); b('furnWood').rect(sideRect(f, .06), y, y + .72);
      const opp = { 0: 2, 2: 0, 1: 3, 3: 1 }[f.r]; const c = sideRect(Object.assign({}, f, { r: opp }), .42, -.3);
      const cx = (c[0] + c[2]) / 2, cz = (c[1] + c[3]) / 2; b('chair').rect([cx - .21, cz - .21, cx + .21, cz + .21], y + .42, y + .47);
    } else if (t === 'table' || t === 'dining') {
      const cx = f.x, cz = f.z, w = Math.min(f.w, 1.3), d = Math.min(f.d, 1.3);
      if (t === 'dining') {
        const tw = Math.min(w, d) > 1.0 ? .8 : Math.min(w, d) - .45;
        b('furnWood').rect([cx - tw / 2 - .1, cz - tw / 2, cx + tw / 2 + .1, cz + tw / 2], y + .72, y + .76); b('furnWood').rect([cx - .05, cz - .05, cx + .05, cz + .05], y, y + .72);
        [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([i, j]) => { const px = cx + i * (tw / 2 + .32), pz = cz + j * (tw / 2 + .28); b('chair').rect([px - .2, pz - .2, px + .2, pz + .2], y + .43, y + .48); b('chair').rect([px - .03, pz - .03, px + .03, pz + .03], y, y + .43); });
      } else {
        b('furnWood').rect([cx - w / 2, cz - d / 2, cx + w / 2, cz + d / 2], y + .72, y + .76); b('furnWood').rect([cx - .05, cz - .05, cx + .05, cz + .05], y, y + .72);
      }
    } else if (t === 'armchair') {
      b('headboard').rect([R[0] + .04, R[1] + .04, R[2] - .04, R[3] - .04], y + .1, y + .42); b('headboard').rect(sideRect(f, .18), y + .42, y + .85);
      const across = f.r === 0 || f.r === 2;
      if (across) { b('headboard').rect([R[0], R[1], R[0] + .14, R[3]], y + .1, y + .62); b('headboard').rect([R[2] - .14, R[1], R[2], R[3]], y + .1, y + .62); }
      else { b('headboard').rect([R[0], R[1], R[2], R[1] + .14], y + .1, y + .62); b('headboard').rect([R[0], R[3] - .14, R[2], R[3]], y + .1, y + .62); }
    } else if (t === 'stool') {
      b('chair').rect([R[0] + .04, R[1] + .04, R[2] - .04, R[3] - .04], y + .62, y + .68); b('chair').rect([f.x - .025, f.z - .025, f.x + .025, f.z + .025], y, y + .62);
    } else if (t === 'chair') {
      b('chair').rect([R[0] + .03, R[1] + .03, R[2] - .03, R[3] - .03], y + .4, y + .46); b('chair').rect(sideRect(f, .06), y + .46, y + .85);
      b('chair').rect([f.x - .03, f.z - .03, f.x + .03, f.z + .03], y, y + .4);
    }
  }

  /* ---------------- viewer ---------------- */
  const flatBox = n => { let b = [1e9, 1e9, -1e9, -1e9]; for (const L in LV) (LV[L].unitFloor[n] || []).forEach(s => s.o.forEach(([x, z]) => { b = [Math.min(b[0], x), Math.min(b[1], z), Math.max(b[2], x), Math.max(b[3], z)]; })); return b; };
  const flatLevel = n => (M.flats.find(f => f.n === n) || {}).level;
  const flatLabel = n => 'Room ' + n;
  function Viewer(host, opts) {
    this.host = host; this.opts = opts = opts || {}; this.mode = opts.mode || 'building'; this.spin = opts.spin !== false;
    const W0 = host.clientWidth || 800, H0 = host.clientHeight || 500;
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: !!opts.capture });
    r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); r.setSize(W0, H0); r.outputEncoding = THREE.sRGBEncoding;
    host.appendChild(r.domElement); r.domElement.style.touchAction = 'none';
    r.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; if (opts.onLost) setTimeout(() => opts.onLost(), 50); }, false);
    const sc = this.scene = new THREE.Scene();
    sc.background = new THREE.Color(opts.bg || '#e6ebe9');
    this.cam = new THREE.PerspectiveCamera(this.mode === 'tour' ? 76 : 40, W0 / H0, .05, 600);
    if (opts.texBase) TEXBASE = opts.texBase;
    this.mats = makeMats();
    sc.add(this.hemi = new THREE.HemisphereLight(0xf6f2ea, 0x6d655a, this.mode === 'tour' ? .72 : .85));
    const sun = this.sun = new THREE.DirectionalLight(0xfff4e2, .62); sun.position.set(-30, 60, -40); sc.add(sun); sc.add(sun.target);
    const fill = this.fill = new THREE.DirectionalLight(0xdfe8f0, .25); fill.position.set(30, 25, 40); sc.add(fill);
    this.bg0 = opts.bg || '#e6ebe9';
    if (this.mode !== 'tour') {
      r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
      sun.castShadow = true; const sz = (window.innerWidth < 700 ? 1024 : 2048); sun.shadow.mapSize.set(sz, sz);
      const c = sun.shadow.camera, ext = 30; c.left = -ext; c.right = ext; c.top = ext; c.bottom = -ext; c.near = 1; c.far = 220; sun.shadow.bias = -.0004; sun.shadow.normalBias = .02;
    }
    this.labels = document.createElement('div'); this.labels.className = 'v3-labels'; host.appendChild(this.labels);
    this.anchors = []; this.levels = {};
    if (this.mode === 'building') this.initBuilding(); else this.initFloor();
    this.bindControls();
    this.scene.traverse(o => { if (o.isMesh) { o.castShadow = !(o.material && o.material.transparent); o.receiveShadow = true; } });
    this.setTime(opts.hour != null ? opts.hour : 13, opts.season || 'summer');
    if (opts.styleName) this.setStyle(opts.styleName);
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(host);
    this.loop = this.loop.bind(this); this.raf = requestAnimationFrame(this.loop);
  }
  Viewer.prototype.initBuilding = function () {
    const sc = this.scene, mats = this.mats;
    sc.add(this.site = buildSite(mats));
    this.shells = [0, 1, 2].map(k => { const g = buildShell(mats, k); sc.add(g); return g; });
    [0, 1, 2].forEach(L => { const g = buildLevel(L, mats, {}); this.levels[L] = g; sc.add(g); });
    sc.add(this.roof = buildRoof(mats));
    this.showNb = !!this.opts.neighbours; this.target = new THREE.Vector3(0, 5, 0); this.theta = .55; this.phi = 1.2; this.rad = 32; this.minR = 8; this.maxR = 90;
    this.setFloor('all');
  };
  Viewer.prototype.setFloor = function (f) {
    this.floor = f;
    const k = f === 'all' ? 9 : f;
    this.shells.forEach((g, i) => g.visible = i <= k);
    [0, 1, 2].forEach(L => this.levels[L].visible = L <= k);
    this.roof.visible = f === 'all';
    (this.site.userData.nb || []).forEach(m => m.visible = f === 'all' && !!this.showNb);
    const sc = this.scene;
    if (this.stair) { sc.remove(this.stair); this.stair.traverse(q => q.geometry && q.geometry.dispose()); }
    sc.add(this.stair = buildStair(this.mats, f === 'all' ? 99 : LV[f].y + LV[f].ceil));
    this.stair.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    const y = f === 'all' ? 5 : LV[f].y + 1;
    this.targetGoal = new THREE.Vector3(0, y, 0);
    this.radGoal = f === 'all' ? 32 : 23; this.phiGoal = f === 'all' ? 1.18 : .72;
    this.setAnchors(); this.occluders = null;
    this.idle = 0;
  };
  /* sun over Oldham (53.54 N); M.north is the bearing of -z */
  Viewer.prototype.setTime = function (hour, season) {
    this.hour = hour; this.season = season = season || this.season || 'summer';
    const N = season === 'winter' ? 355 : 172, lat = 53.54 * Math.PI / 180;
    const decl = 23.44 * Math.PI / 180 * Math.sin(2 * Math.PI * (284 + N) / 365);
    const solar = hour - (season === 'summer' ? 1 : 0) - .2, HA = (solar - 12) * 15 * Math.PI / 180;
    const sinAlt = Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(HA), alt = Math.asin(sinAlt);
    const az = Math.atan2(Math.sin(HA), Math.cos(HA) * Math.sin(lat) - Math.tan(decl) * Math.cos(lat)) + Math.PI;
    const a2 = az - (M.north - 180) * Math.PI / 180;
    const dir = new THREE.Vector3(-Math.cos(alt) * Math.sin(a2), Math.sin(alt), Math.cos(alt) * Math.cos(a2));
    this.sunAlt = alt * 180 / Math.PI; this.sunAz = az * 180 / Math.PI;
    const day = Math.max(0, Math.min(1, (this.sunAlt + 4) / 14)), lowSun = Math.max(0, 1 - Math.abs(this.sunAlt - 6) / 10) * day;
    const tgt = this.target ? this.target.clone() : new THREE.Vector3();
    this.sun.position.copy(tgt).addScaledVector(dir.y > 0 ? dir : new THREE.Vector3(dir.x, .05, dir.z).normalize(), 110);
    this.sun.target.position.copy(tgt); this.sun.target.updateMatrixWorld();
    this.sun.intensity = .78 * day * (this.mode === 'tour' ? .35 : 1); this.sun.color.setHSL(.09, .2 + .5 * lowSun, .9 - .15 * lowSun);
    this.sun.visible = day > .02;
    this.fill.intensity = .1 + .18 * day;
    this.hemi.intensity = this.mode === 'tour' ? .5 + .2 * day : .22 + .63 * day;
    if (this.mode === 'tour') this.hemi.color.set(day < .5 ? '#ffe2b8' : '#f6f2ea');
    const night = new THREE.Color('#162030'), dusk = new THREE.Color('#e7c7a6'), base = new THREE.Color(this.bg0);
    this.scene.background = night.clone().lerp(base, day).lerp(dusk, lowSun * .55);
    const g = this.mats.glass; g.emissive = g.emissive || new THREE.Color(); g.emissive.set('#ffbe6b').convertSRGBToLinear(); const outside = this.mode !== 'tour'; g.emissiveIntensity = outside ? 1.4 * (1 - day) : 0; g.opacity = outside ? .26 + .5 * (1 - day) : .26;
    if (this.pano) this.pano.material.color.setRGB(.08 + .92 * day, .1 + .9 * day, .16 + .84 * day).lerp(new THREE.Color(1, .82, .66), lowSun * .5);
    return { alt: this.sunAlt, az: this.sunAz };
  };
  const STYLES = {
    oak: { wood: '#b98f63', part: '#f6f3ee', core: '#efebe4', sofa: '#4a6072', unit: '#e8e4dd', top: '#353a40', furnWood: '#8b6446', throw: '#c2601a' },
    walnut: { wood: '#6e4a32', part: '#ede7dd', core: '#e6dfd4', sofa: '#2f3b45', unit: '#2f3438', top: '#d8d2c8', furnWood: '#4a3224', throw: '#b08a4a' },
    scandi: { wood: '#dccaa9', part: '#fbfaf7', core: '#f5f3ee', sofa: '#a7b0b3', unit: '#ffffff', top: '#c3c8cc', furnWood: '#c9ad85', throw: '#7d9a8a' }
  };
  Viewer.prototype.setStyle = function (name) {
    const st = STYLES[name]; if (!st) return; this.styleName = name;
    for (const k in st) if (this.mats[k]) this.mats[k].color.set(st[k]).convertSRGBToLinear();
  };
  Viewer.prototype.setNeighbours = function (on) { this.showNb = !!on; (this.site && this.site.userData.nb || []).forEach(m => m.visible = this.floor === 'all' && this.showNb); this.occluders = null; };
  Viewer.prototype.setSpin = function (on) { this.spin = !!on; this.idle = on ? 9999 : 0; };
  Viewer.prototype.showRear = function () {
    this.setFloor('all'); this.thetaGoal = Math.PI - .55; this.phiGoal = 1.15; this.radGoal = 36; this.targetGoal = new THREE.Vector3(0, 5, -1);
  };
  Viewer.prototype.setAnchors = function () {
    const f = this.floor, A = [];
    const add = (x, y, z, t, k) => A.push({ p: new THREE.Vector3(x - CX, y, z - CZ), t, k });
    if (f === 'all') {
      add(6.0, V.G + 3.1, M.D + .5, 'Front door · Greaves Street', 'core');
      add(2.4, V.G + 1.6, M.D + .5, 'Ground floor · Rooms 1–4', 'flat');
      add(9.6, V.F1 + 1.6, M.D + .5, 'First floor · Rooms 5–7', 'flat');
      add(6.0, V.F2 + 2.4, 10.9, 'Second floor · Rooms 8–10', 'flat');
      add(11.1, V.G + 2.6, -1.6, 'Rear door and ramp', 'room');
    } else {
      const lv = LV[f], y = lv.y;
      lv.units.forEach(n => { const r = lv.rooms.find(q => q.flat === n && /^Bedroom/.test(q.name)); if (r) add(r.x, y + 1.5, r.z, flatLabel(n), 'flat'); });
      lv.commonRooms.forEach(r => { if (!/^(Hall|Landing|Stair)$/.test(r.name)) add(r.x, y + 1.3, r.z, r.name, /^Kitchen/.test(r.name) ? 'core' : 'room'); });
    }
    this.anchors = A; this.labels.innerHTML = ''; this.occluders = null;
    A.forEach(a => { const d = document.createElement('span'); d.className = 'v3-tag v3-' + a.k; d.textContent = a.t; this.labels.appendChild(d); a.el = d; });
  };
  // the second floor is in the roof: sloping ceilings down to the knee walls, flat over the middle, recessed at each dormer
  function roofCeiling(L, y, ceil) {
    const c = new Prisms(), lv = LV[L], top = y + ceil;
    const kF = (V.RIDGE - V.EAVES_F) / (V.FRONT_Z - V.RIDGE_Z), kR = (V.RIDGE - V.EAVES_R) / (V.RIDGE_Z - .88);
    const cF = z => roofF(z) - .25, cR = z => roofR(z) - .25;
    const zF = V.FRONT_Z - (top + .25 - V.EAVES_F) / kF, zR = .88 + (top + .25 - V.EAVES_R) / kR;
    const dorm = f => (lv.dormers || []).filter(d => d.f === f).map(d => [d.x0, d.x1]).sort((a, b) => a[0] - b[0]);
    const runs = (x0, x1, cut) => { const out = []; let a = x0; cut.forEach(([p, q]) => { if (p > a) out.push([a, p]); a = Math.max(a, q); }); if (x1 > a) out.push([a, x1]); return out; };
    c.face([[.36, top, zR], [11.68, top, zR], [11.68, top, zF], [.36, top, zF]], false);
    runs(.36, 11.68, dorm('f')).forEach(([a, b]) => c.face([[a, top, zF], [b, top, zF], [b, cF(10.7), 10.7], [a, cF(10.7), 10.7]], false));
    runs(.36, 8.99, dorm('r')).forEach(([a, b]) => c.face([[a, cR(2.3), 2.3], [b, cR(2.3), 2.3], [b, top, zR], [a, top, zR]], false));
    c.face([[8.99, top, .88], [11.68, top, .88], [11.68, top, zR], [8.99, top, zR]], false);
    (lv.dormers || []).forEach(d => {
      const front = d.f === 'f', zk = front ? 10.7 : 2.3, dy = top + .28, zc = front ? V.FRONT_Z - (dy + .25 - V.EAVES_F) / kF : .88 + (dy + .25 - V.EAVES_R) / kR;
      const cz = front ? cF : cR;
      c.face([[d.x0, dy, zk], [d.x1, dy, zk], [d.x1, dy, zc], [d.x0, dy, zc]], false);
      [d.x0, d.x1].forEach(x => c.face([[x, cz(zk), zk], [x, dy, zk], [x, dy, zc], [x, cz(zc), zc]], false));
    });
    return c;
  }
  Viewer.prototype.initFloor = function () {
    const sc = this.scene, mats = this.mats, o = this.opts, pos = o.pos || 1, L = o.level != null ? o.level : flatLevel(pos), host = this.host, lvd = LV[L];
    for (let k = 0; k <= L; k++) sc.add(buildShell(mats, k));
    for (let k = 0; k < L; k++) sc.add(buildLevel(k, mats, { detail: false }));
    { const g = buildLevel(L, mats, { focusFlat: this.mode === 'floor' ? pos : 0, detail: true }); sc.add(g); this.levels[L] = g; }
    sc.add(buildStair(mats, lvd.y + lvd.ceil));
    const rooms = lvd.rooms.filter(r => r.flat === pos).concat(lvd.commonRooms.map(r => Object.assign({ flat: 0 }, r))), bb = flatBox(pos);
    const cx = (bb[0] + bb[2]) / 2 - CX, cz = (bb[1] + bb[3]) / 2 - CZ, y = lvd.y;
    const site = buildSite(mats); sc.add(site);
    if (this.mode === 'floor') {
      (site.userData.nb || []).forEach(m => m.visible = false);
      this.target = new THREE.Vector3(cx * .5, y + .5, cz * .5); this.theta = Math.atan2(cx, cz) + .35; this.phi = .66;
      this.rad = 19; this.minR = 5; this.maxR = 60;
      this.anchors = [];
      lvd.units.forEach(n => { const r = lvd.rooms.find(q => q.flat === n && /^Bedroom/.test(q.name)); if (r) this.anchors.push({ p: new THREE.Vector3(r.x - CX, y + 1.4, r.z - CZ), t: n === pos ? flatLabel(n) + ' · this room' : flatLabel(n), k: n === pos ? 'flat' : 'room' }); });
      lvd.commonRooms.forEach(r => { if (/^Kitchen|^Living|^Bathroom/.test(r.name)) this.anchors.push({ p: new THREE.Vector3(r.x - CX, y + 1.3, r.z - CZ), t: r.name, k: 'core' }); });
      this.anchors.sort((a, b) => (b.k === 'flat') - (a.k === 'flat'));
      this.labels.innerHTML = ''; this.anchors.forEach(a => { const d = document.createElement('span'); d.className = 'v3-tag v3-' + a.k; d.textContent = a.t; this.labels.appendChild(d); a.el = d; });
    } else {
      const c = L === 2 ? roofCeiling(L, y, lvd.ceil) : new Prisms();
      if (L < 2) { for (const n in lvd.unitFloor) lvd.unitFloor[n].forEach(s => c.poly(s.o, s.h, y + lvd.ceil - .04, y + lvd.ceil)); lvd.common.forEach(s => c.poly(s.o, s.h, y + lvd.ceil - .04, y + lvd.ceil)); }
      const cm = c.mesh(std('#f1eee8', { side: THREE.DoubleSide, emissive: '#d9d4cc', emissiveIntensity: .45 })); if (cm) sc.add(cm);
      if (L === 2) sc.add(buildRoof(mats));
      rooms.forEach(r => { const p = new THREE.PointLight(0xfff0dc, .3, 6.5, 1.8); p.position.set(r.x - CX, y + lvd.ceil - .3, r.z - CZ); sc.add(p); });
      const pano = new THREE.Mesh(new THREE.CylinderGeometry(160, 160, 120, 64, 1, true), new THREE.MeshBasicMaterial({ map: panoramaTex(), side: THREE.BackSide, fog: false }));
      pano.material.map.wrapS = THREE.RepeatWrapping; pano.material.map.repeat.x = -1; pano.position.y = 22; sc.add(pano); this.pano = pano;
      sc.background = new THREE.Color('#e4e9ec');
      this.eyeY = y + 1.6; this.yaw = 0; this.pitch = -.05; this.L = L; this.rooms = rooms;
      this.wins = M.glaz.filter(q => q.y0 >= y - .1 && q.y0 < y + lvd.ceil).map(q => q.ax === 'x' ? [(q.a + q.b) / 2, q.c] : [q.c, (q.a + q.b) / 2]);
      this.buildGrid(L, pos);
      this.cam.position.set(0, this.eyeY, 0);
      this.floorPlane = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshBasicMaterial({ visible: false }));
      this.floorPlane.rotation.x = -Math.PI / 2; this.floorPlane.position.y = y; sc.add(this.floorPlane);
      const start = rooms.find(r => /^Bedroom/.test(r.name)) || rooms[0], [sx, sz] = this.nearestFree(start.x, start.z);
      this.pos3 = new THREE.Vector3(sx - CX, this.eyeY, sz - CZ); this.goal = this.pos3.clone();
      this.yaw = this.bestYaw(sx, sz); this.cam.position.copy(this.pos3);
      this.fadeEl = document.createElement('div'); this.fadeEl.className = 'v3-fade'; host.appendChild(this.fadeEl);
      this.goRoom(this.rooms.indexOf(start), true);
    }
  };
  /* walk-through collision: walls, glazing and furniture rasterised to 5 cm cells */
  Viewer.prototype.buildGrid = function (L, pos) {
    const lv = LV[L], RES = .05, X0 = -.5, Z0 = -.5, W = Math.ceil(13 / RES), Hh = Math.ceil(13.5 / RES);
    const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = Hh; const g = c.getContext('2d'); g.setTransform(1 / RES, 0, 0, 1 / RES, -X0 / RES, -Z0 / RES); g.fillStyle = '#000'; g.strokeStyle = '#000'; return [c, g]; };
    const poly = (g, ring, holes) => { g.beginPath(); [ring].concat(holes || []).forEach(r => { r.forEach(([x, z], i) => i ? g.lineTo(x, z) : g.moveTo(x, z)); g.closePath(); }); g.fill('evenodd'); };
    const [cw, gw] = mk(), [cf, gf] = mk(), [ca, ga] = mk();
    const RW = r => gw.fillRect(r[0], r[1], r[2] - r[0], r[3] - r[1]);
    M.walls.filter(w => w.y0 <= lv.y + .5 && w.y1 >= lv.y + 1.2).forEach(w => RW(w.r));
    M.glaz.filter(q => q.y0 < lv.y + 2 && q.y1 > lv.y + .5).forEach(q => { const h = .12; RW(q.ax === 'x' ? [q.a, q.c - h, q.b, q.c + h] : [q.c - h, q.a, q.c + h, q.b]); });
    lv.part.forEach(w => poly(gw, w.o, w.h));
    (lv.diag || []).forEach(([a, c]) => { gw.lineWidth = .12; gw.beginPath(); gw.moveTo(a[0], a[1]); gw.lineTo(c[0], c[1]); gw.stroke(); });
    if (L < 2) { gw.lineWidth = .3; gw.beginPath(); [[4.55, .88], [5.18, .26], [7.18, .26], [8.0, .88]].forEach(([x, z], i) => i ? gw.lineTo(x, z) : gw.moveTo(x, z)); gw.stroke(); }
    const R = r => gf.fillRect(r[0], r[1], r[2] - r[0], r[3] - r[1]);
    lv.furn.forEach(f => { const k = f.t === 'dining' ? .5 : 1; R([f.x - f.w / 2 * k, f.z - f.d / 2 * k, f.x + f.w / 2 * k, f.z + f.d / 2 * k]); });
    lv.fix.forEach(f => R(f.b)); lv.kit.forEach(k => R(k.b));
    lv.tall.forEach(R);
    R([M.stair[0], M.stair[1], M.stair[2], 4.05]);   // the stair well
    // walkable area: every room on this floor, the shared kitchens and landings included
    for (const n in lv.unitFloor) lv.unitFloor[n].forEach(s => poly(ga, s.o, s.h));
    lv.common.forEach(s => poly(ga, s.o, s.h));
    const dw = gw.getImageData(0, 0, W, Hh).data, df = gf.getImageData(0, 0, W, Hh).data, da = ga.getImageData(0, 0, W, Hh).data;
    this.occ = { X0, Z0, RES, W, Hh, wall: i => dw[i * 4 + 3] > 60, furn: i => df[i * 4 + 3] > 60, area: i => da[i * 4 + 3] > 60 };
    const c = .15, g = this.grid = { x0: X0, z0: Z0, c, nx: Math.ceil(13 / c), nz: Math.ceil(13.5 / c) };
    g.free = new Uint8Array(g.nx * g.nz);
    for (let j = 0; j < g.nz; j++) for (let i = 0; i < g.nx; i++) g.free[j * g.nx + i] = this.blocked(g.x0 + (i + .5) * c, g.z0 + (j + .5) * c, .2) ? 0 : 1;
  };
  Viewer.prototype.blocked = function (x, z, rad, wallsOnly) {
    rad = rad == null ? .22 : rad; const O = this.occ; if (!O) return false;
    const cell = (px, pz) => { const i = Math.floor((px - O.X0) / O.RES), j = Math.floor((pz - O.Z0) / O.RES); return (i < 0 || j < 0 || i >= O.W || j >= O.Hh) ? -1 : j * O.W + i; };
    const c0 = cell(x, z); if (c0 < 0 || !O.area(c0)) return true;
    const n = rad > .06 ? 12 : 1;
    for (let k = 0; k < n; k++) {
      const a = k / n * Math.PI * 2, rr = n === 1 ? 0 : rad;
      for (const s of n === 1 ? [0] : [1, .5]) {
        const ci = cell(x + Math.cos(a) * rr * s, z + Math.sin(a) * rr * s); if (ci < 0) return true;
        if (O.wall(ci)) return true; if (!wallsOnly && s === 1 && O.furn(cell(x + Math.cos(a) * rr * .6, z + Math.sin(a) * rr * .6))) return true;
      }
    }
    return O.wall(c0) || (!wallsOnly && O.furn(c0));
  };
  Viewer.prototype.nearestFree = function (x, z) {
    const g = this.grid; if (!g) return [x, z];
    let i0 = Math.floor((x - g.x0) / g.c), j0 = Math.floor((z - g.z0) / g.c);
    for (let r = 0; r < 25; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
      if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
      const i = i0 + di, j = j0 + dj;
      if (i >= 0 && j >= 0 && i < g.nx && j < g.nz && g.free[j * g.nx + i]) return [g.x0 + (i + .5) * g.c, g.z0 + (j + .5) * g.c];
    }
    return [x, z];
  };
  Viewer.prototype.viewYaw = function (x, z) {
    let best = null, bd = 0;
    for (const [wx, wz] of this.wins || []) {
      const d = Math.hypot(wx - x, wz - z); if (d > 8 || d < 1.2) continue;
      let ok = true;
      for (let t = .1; t < d - .5; t += .1) { const px = x + (wx - x) * t / d, pz = z + (wz - z) * t / d, O = this.occ, i = Math.floor((px - O.X0) / O.RES) + Math.floor((pz - O.Z0) / O.RES) * O.W; if (O.wall(i)) { ok = false; break; } }
      if (ok && d > bd) { bd = d; best = Math.atan2(-(wx - x), -(wz - z)); }
    }
    return best == null ? this.bestYaw(x, z) : best;
  };
  Viewer.prototype.bestYaw = function (x, z) {
    const ray = a => { const dx = -Math.sin(a), dz = -Math.cos(a); let d = 0; while (d < 12 && !this.blocked(x + dx * d, z + dz * d, 0, true)) d += .1; return d; };
    let best = 0, bl = -1;
    for (let k = 0; k < 36; k++) { const a = k / 36 * Math.PI * 2; let sum = 0; for (const o of [-.5, -.25, 0, .25, .5]) sum += Math.min(ray(a + o), 7); if (sum > bl) { bl = sum; best = a; } }
    return best;
  };
  Viewer.prototype.goRoom = function (i, instant) {
    const r = this.rooms[i]; if (!r) return;
    // a bedroom: stand by the foot of the bed and look back at it
    const lvd = LV[this.L], bed = /^Bedroom/.test(r.name) ? lvd.furn.find(f => /^bed/.test(f.t) && f.flat === r.flat) : null;
    if (bed) {
      const o = { 0: [0, 1], 2: [0, -1], 1: [-1, 0], 3: [1, 0] }[bed.r], aim = [bed.x, bed.z];
      let best = null;
      for (const ang of [.45, -.45, .2, -.2, .75, -.75, 1.0, -1.0, 0]) { for (let d = 3.4; d >= 1.2; d -= .15) {
        const ca = Math.cos(ang), sa = Math.sin(ang), ux = o[0] * ca - o[1] * sa, uz = o[0] * sa + o[1] * ca, qx = aim[0] + ux * d, qz = aim[1] + uz * d;
        if (this.blocked(qx, qz, .22)) continue;
        let clear = true; for (let k = .3; k < d - .2; k += .1) if (this.blocked(aim[0] + ux * k, aim[1] + uz * k, 0, true)) { clear = false; break; }
        if (clear) { best = [qx, qz]; break; }
      } if (best) break; }
      if (best) {
        const [qx, qz] = best, yaw = Math.atan2(-(aim[0] - qx), -(aim[1] - qz)), f = this.fadeEl;
        const jump = () => { this.pos3.set(qx - CX, this.eyeY, qz - CZ); this.goal = this.pos3.clone(); this.path = null; this.yaw = yaw; this.yawGoal = null; this.pitch = -.2; this.idle = 0; };
        if (!f || instant) return jump(); f.style.opacity = 1; setTimeout(() => { jump(); f.style.opacity = 0; }, 220); return;
      }
    }
    let [px, pz] = this.nearestFree(r.x, r.z);
    const yaw = /Hall|Landing|Stair/.test(r.name) ? this.bestYaw(px, pz) : this.viewYaw(px, pz), f = this.fadeEl;
    const bx = Math.sin(yaw), bz = Math.cos(yaw);
    for (let d = 0; d < 1.6; d += .1) { if (this.blocked(px + bx * .1, pz + bz * .1, .3)) break; px += bx * .1; pz += bz * .1; }
    const jump = () => { this.pos3.set(px - CX, this.eyeY, pz - CZ); this.goal = this.pos3.clone(); this.path = null; this.yaw = yaw; this.yawGoal = null; this.pitch = -.05; this.idle = 0; };
    if (!f || instant) return jump();
    f.style.opacity = 1; setTimeout(() => { jump(); f.style.opacity = 0; }, 220);
  };
  Viewer.prototype.findPath = function (x0, z0, x1, z1) {
    const g = this.grid; if (!g) return null;
    const ci = (x, z) => [Math.floor((x - g.x0) / g.c), Math.floor((z - g.z0) / g.c)];
    [x0, z0] = this.nearestFree(x0, z0); [x1, z1] = this.nearestFree(x1, z1);
    const [si, sj] = ci(x0, z0), [ti, tj] = ci(x1, z1);
    const ok = (i, j) => i >= 0 && j >= 0 && i < g.nx && j < g.nz && g.free[j * g.nx + i];
    if (!ok(ti, tj)) return null;
    const prev = new Int32Array(g.nx * g.nz).fill(-1), q = [sj * g.nx + si]; prev[q[0]] = q[0];
    for (let h = 0; h < q.length; h++) {
      const k = q[h]; if (k === tj * g.nx + ti) break;
      const i = k % g.nx, j = (k / g.nx) | 0;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const a = i + di, b = j + dj, n = b * g.nx + a;
        if (ok(a, b) && prev[n] < 0 && (!di || !dj || (ok(i + di, j) && ok(i, j + dj)))) { prev[n] = k; q.push(n); }
      }
    }
    let k = tj * g.nx + ti; if (prev[k] < 0) return null;
    const pts = []; while (k !== prev[k]) { pts.push(k); k = prev[k]; }
    pts.reverse();
    const out = pts.filter((_, n) => n % 3 === 2 || n === pts.length - 1).map(k => new THREE.Vector3(g.x0 + ((k % g.nx) + .5) * g.c - CX, this.eyeY, g.z0 + (((k / g.nx) | 0) + .5) * g.c - CZ));
    return out;
  };
  Viewer.prototype.bindControls = function () {
    const el = this.renderer.domElement, pts = new Map(); let pinch = 0, moved = 0;
    this.idle = 0; this.keys = {};
    const stop = () => { if (this.spin && this.opts.onSpin) { this.spin = false; this.opts.onSpin(false); } else this.spin = false; };
    el.addEventListener('pointerdown', e => { stop(); el.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = 0; this.idle = 0; });
    el.addEventListener('pointermove', e => {
      if (this.mode !== 'tour' && !pts.size) this.hover(e);
      if (!pts.has(e.pointerId)) return;
      const p = pts.get(e.pointerId), dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy); this.idle = 0;
      if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) this.zoom(pinch / d); pinch = d; return; }
      if (this.mode === 'tour') { this.yaw += dx * .005; this.pitch = Math.max(-1, Math.min(1, this.pitch + dy * .004)); this.yawGoal = null; }
      else if (e.buttons === 2 || e.shiftKey) { this.pan(dx, dy); }
      else { this.theta -= dx * .007; this.phi = Math.max(.12, Math.min(1.45, this.phi - dy * .005)); }
    });
    const up = e => {
      if (pts.has(e.pointerId) && moved < 6) this.click(e);
      pts.delete(e.pointerId); pinch = 0;
    };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', e => { pts.delete(e.pointerId); pinch = 0; });
    el.addEventListener('contextmenu', e => e.preventDefault());
    el.addEventListener('wheel', e => { stop(); e.preventDefault(); this.zoom(e.deltaY > 0 ? 1.08 : .93); this.idle = 0; }, { passive: false });
    el.tabIndex = 0;
    el.addEventListener('keydown', e => { this.keys[e.key.toLowerCase()] = true; if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(e.key.toLowerCase())) e.preventDefault(); });
    el.addEventListener('keyup', e => { this.keys[e.key.toLowerCase()] = false; });
  };
  Viewer.prototype.zoom = function (f) {
    if (this.mode === 'tour') { this.cam.fov = Math.max(40, Math.min(90, this.cam.fov * f)); this.cam.updateProjectionMatrix(); }
    else { this.rad = Math.max(this.minR, Math.min(this.maxR, this.rad * f)); this.radGoal = null; }
  };
  Viewer.prototype.pan = function (dx, dy) {
    const s = this.rad * .0016, right = new THREE.Vector3(Math.cos(this.theta), 0, -Math.sin(this.theta)), fwd = new THREE.Vector3(Math.sin(this.theta), 0, Math.cos(this.theta));
    this.target.addScaledVector(right, -dx * s).addScaledVector(fwd, -dy * s); this.targetGoal = null;
  };
  Viewer.prototype.pick = function (e) {
    const rc = new THREE.Raycaster(), r = this.renderer.domElement.getBoundingClientRect();
    rc.setFromCamera({ x: (e.clientX - r.left) / r.width * 2 - 1, y: -(e.clientY - r.top) / r.height * 2 + 1 }, this.cam);
    return rc;
  };
  Viewer.prototype.flatAt = function (e) {
    if (this.mode !== 'building' || this.floor === 'all') return null;
    const lv = this.levels[this.floor]; if (!lv.userData.floorGroup) return null;
    const hit = this.pick(e).intersectObjects(lv.userData.floorGroup.children.filter(m => m.userData.flat))[0];
    return hit ? hit.object : null;
  };
  Viewer.prototype.hover = function (e) {
    const o = this.flatAt(e);
    if (this.hovered && this.hovered !== o) { this.hovered.material = this.hovered.userData.baseMat || this.mats.carpet; }
    if (o) { if (!this.hoverMat) this.hoverMat = std('#f2b53a', { roughness: .7 }); o.material = this.hoverMat; }
    this.hovered = o; this.renderer.domElement.style.cursor = o ? 'pointer' : 'grab';
  };
  Viewer.prototype.click = function (e) {
    if (this.mode === 'tour') {
      const hit = this.pick(e).intersectObject(this.floorPlane)[0]; if (!hit) return;
      const x = hit.point.x + CX, z = hit.point.z + CZ;
      const path = this.findPath(this.pos3.x + CX, this.pos3.z + CZ, x, z);
      if (path && path.length) { this.path = path; this.goal = path.shift(); this.yawGoal = null; this.idle = 0; }
      return;
    }
    const o = this.flatAt(e);
    if (o && this.opts.onFlat) this.opts.onFlat(o.userData.flat);
  };
  Viewer.prototype.resize = function () {
    const w = this.host.clientWidth, h = this.host.clientHeight; if (!w || !h) return;
    this.renderer.setSize(w, h); this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
  };
  Viewer.prototype.loop = function () {
    if (this.dead) return; this.raf = requestAnimationFrame(this.loop); if (this.paused || this.lost) return; this.idle++;
    const cam = this.cam;
    if (this.mode === 'tour') {
      const k = this.keys, sp = .055; let mx = 0, mz = 0;
      if (k['w'] || k['arrowup']) mz -= 1; if (k['s'] || k['arrowdown']) mz += 1; if (k['a']) mx -= 1; if (k['d']) mx += 1;
      if (k['arrowleft']) this.yaw += .03; if (k['arrowright']) this.yaw -= .03;
      if (mx || mz) {
        const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
        const dx = (mx * c + mz * s) * sp, dz = (-mx * s + mz * c) * sp;
        const nx = this.pos3.x + dx, nz = this.pos3.z + dz;
        if (!this.blocked(nx + CX, this.pos3.z + CZ)) this.pos3.x = nx;
        if (!this.blocked(this.pos3.x + CX, nz + CZ)) this.pos3.z = nz;
        this.goal.copy(this.pos3); this.yawGoal = null; this.idle = 0;
      } else {
        const d = this.goal.clone().sub(this.pos3), L = d.length();
        if (L > .01) {
          const step = d.multiplyScalar(Math.min(1, .06 / L));
          this.pos3.add(step);
          if (this.path && this.path.length === 0) { }
        } else if (this.path && this.path.length) this.goal = this.path.shift();
      }
      if (this.yawGoal != null) { let dy = this.yawGoal - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.yaw += dy * .08; if (Math.abs(dy) < .002) this.yawGoal = null; }
      else if (this.idle > 300 && this.spin) this.yaw += .0012;
      cam.position.copy(this.pos3); cam.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    } else {
      if (this.targetGoal) { this.target.lerp(this.targetGoal, .08); if (this.target.distanceTo(this.targetGoal) < .01) this.targetGoal = null; }
      if (this.radGoal) { this.rad += (this.radGoal - this.rad) * .08; if (Math.abs(this.radGoal - this.rad) < .05) this.radGoal = null; }
      if (this.thetaGoal != null) { let d = this.thetaGoal - this.theta; d = Math.atan2(Math.sin(d), Math.cos(d)); this.theta += d * .06; if (Math.abs(d) < .002) this.thetaGoal = null; }
      if (this.phiGoal) { this.phi += (this.phiGoal - this.phi) * .08; if (Math.abs(this.phiGoal - this.phi) < .002) this.phiGoal = null; }
      if (this.idle > 220 && !this.opts.still && this.spin) this.theta += .0016;
      const fit = Math.max(1, Math.min(1.9, 1.3 / (cam.aspect || 1))), R = this.rad * fit;   // pull back on tall, narrow screens so the whole building fits
      cam.position.set(this.target.x + R * Math.sin(this.phi) * Math.sin(this.theta), this.target.y + R * Math.cos(this.phi), this.target.z + R * Math.sin(this.phi) * Math.cos(this.theta));
      cam.lookAt(this.target);
    }
    this.renderer.render(this.scene, cam);
    if (!this.readyFired) { this.readyFired = true; if (this.opts.onReady) setTimeout(() => this.opts.onReady(), 0); }
    // labels: pinned to their 3D point, hidden when something solid is in front, and never stacked on each other
    if (this.anchors.length) this.updateLabels();
  };
  Viewer.prototype.collectOccluders = function () {
    const list = [];
    this.scene.traverseVisible(o => {
      if (!o.isMesh || !o.geometry) return;
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      if (!m || m.transparent || m.visible === false || (m.side === THREE.BackSide)) return;
      list.push(o);
    });
    this.occluders = list; this.occK = 0;
    for (const a of this.anchors) a.hidden = false;
  };
  Viewer.prototype.updateLabels = function () {
    const cam = this.cam, w = this.host.clientWidth, h = this.host.clientHeight, v = new THREE.Vector3();
    if (!this.occluders) this.collectOccluders();
    // occlusion: test a few labels per frame against the solid geometry between the camera and the label
    const rc = this.rc || (this.rc = new THREE.Raycaster()), n = this.anchors.length, per = Math.min(n, 4);
    for (let i = 0; i < per; i++) {
      const a = this.anchors[this.occK++ % n];
      const dir = a.p.clone().sub(cam.position), dist = dir.length(); dir.normalize();
      rc.set(cam.position, dir); rc.near = .05; rc.far = Math.max(.1, dist - .45);
      a.hidden = rc.intersectObjects(this.occluders, false).length > 0;
    }
    // project, then place in priority order, nudging or dropping labels that would overlap
    const placed = [];
    const over = (r) => placed.some(q => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1]);
    for (const a of this.anchors) {
      v.copy(a.p).project(cam);
      let show = !a.hidden && v.z < 1 && Math.abs(v.x) < 1.02 && Math.abs(v.y) < 1.02;
      let x = (v.x * .5 + .5) * w, y = (-v.y * .5 + .5) * h;
      if (show) {
        if (!a.w) { a.w = a.el.offsetWidth || 80; a.h = a.el.offsetHeight || 22; }
        let ok = false;
        for (const dy of [0, -(a.h + 3), a.h + 3]) {
          const r = [x - a.w / 2 - 2, y + dy - a.h / 2 - 1, x + a.w / 2 + 2, y + dy + a.h / 2 + 1];
          if (!over(r)) { placed.push(r); y += dy; ok = true; break; }
        }
        show = ok;
      }
      if (show) { a.el.style.visibility = 'visible'; a.el.style.opacity = 1; a.el.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`; }
      else { a.el.style.opacity = 0; a.el.style.visibility = 'hidden'; }
    }
  };
  Viewer.prototype.dispose = function () {
    if (this.dead) return; this.dead = true; cancelAnimationFrame(this.raf); this.ro.disconnect();
    this.scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); } });
    this.renderer.dispose(); try { this.renderer.forceContextLoss(); } catch (e) { } this.renderer.domElement.remove(); this.labels.remove(); if (this.fadeEl) this.fadeEl.remove();
  };
  window.OH3D = { Viewer, M, CX, CZ };
})();
