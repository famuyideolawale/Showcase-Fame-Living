/* Cromarty House 3D viewer.
   Geometry comes from window.CH_MODEL, extracted from the architect's drawings
   (LAS26001 Rev A warrant plans and elevations, Nov 2026, for the flats, roof and garden; planning drawings 221402/DPP for ground and basement;
   materials, roof windows, lanes and neighbours follow the Nov 2026 renders).
   Units: metres. Plan x to the right, plan z down the drawing (Regent Quay / harbour is at -z). */
(function () {
  const M = window.CH_MODEL;
  if (!M) return;
  const H = M.H, WH = M.wallH, CX = 16.6, CZ = 12.6;
  const FLATS_PER_FLOOR = 7;
  const LETTERS = 'ABCDEFG';
  const LV = L => (L === 4 && M.t4) ? M.t4 : M.typ;            // the fourth floor (in the roof) has its own layout
  const FL = L => (L === 4 && M.flats4) ? M.flats4 : M.flats;
  const EAVE = 4 * H + .25, TOPY = 4 * H + 3.35, APEX = 4 * H + 4.35;

  /* ---------------- geometry helpers ---------------- */
  function Boxes(cls) { this.p = []; this.n = []; this.i = []; this.u = []; this.v = 0; if (cls) { this.cls = cls; this.ig = [[], [], []]; } }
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
      for (const c of q) { this.p.push(c[0], c[1], c[2]); this.n.push(nn[0], nn[1], nn[2]); this.u.push(nn[0] ? c[2] + CZ : c[0] + CX, nn[1] ? c[2] + CZ : c[1]); }
      if (this.cur) { if (!this.c) this.c = []; for (let j = 0; j < 4; j++) this.c.push(this.cur[0], this.cur[1], this.cur[2]); }
      const v = this.v, ix = this.cls ? this.ig[this.cls(nn, q)] : this.i; ix.push(v, v + 1, v + 2, v, v + 2, v + 3); this.v += 4;
    }
  };
  Boxes.prototype.rect = function (r, y0, y1) { this.add(r[0], y0, r[1], r[2], y1, r[3]); };
  Boxes.prototype.mesh = function (mat) {
    if (!this.v) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    if (this.c) g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    let idx = this.i;
    if (this.cls) { idx = []; this.ig.forEach((a, k) => { if (a.length) g.addGroup(idx.length, a.length, k); idx = idx.concat(a); }); if (!Array.isArray(mat)) g.clearGroups(); }
    g.setIndex(this.v > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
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

  /* ---------------- facade: which face of an outside wall is street front, rear/side brick or inside ---------------- */
  function inOutline(x, z) {
    const P = M.outline; if (!P) return false; let c = false;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j];
      if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; }
    return c;
  }
  const FRONT_Z = 5.25;   // the Regent Quay front (main front at z 5.1, the gable wing at z 0.35)
  function extClass(nn, q) {   // 0 brick with granite bands (rear and sides), 1 granite ashlar (Regent Quay front), 2 inside
    if (nn[1]) return 2;
    if (nn[2] < 0 && (q[0][2] + CZ) < FRONT_Z + .8) return 1;
    const x = (q[0][0] + q[2][0]) / 2 + CX + nn[0] * .06, z = (q[0][2] + q[2][2]) / 2 + CZ + nn[2] * .06;
    if (inOutline(x, z)) return 2;
    return nn[2] < 0 || (nn[0] && z < FRONT_Z) ? 1 : 0;
  }

  /* ---------------- materials ---------------- */
  const std = (c, o) => { const m = new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .88, metalness: 0 }, o || {})); m.color.convertSRGBToLinear(); if (m.emissive) m.emissive.convertSRGBToLinear(); return m; };
  /* each flat's kitchen, from the kitchen designs (December 2026): base units, wall units, worktop, splashback, island */
  const KC = { oak: '#c8955c', walnut: '#5b3b2a', navy: '#2f4560', sage: '#b3c6ae', mint: '#b4cbc3', charcoal: '#3e4348', cream: '#ece6da',
    greige: '#ddd3c6', taupe: '#cbbfb1', white: '#f3f2ef', marble: '#efedea', oakTop: '#b98a55', splash: '#f1efeb', darkMarble: '#3c5461' };
  const K = (base, wall, top, island, islandTop, splash, tall) => ({ base: KC[base], wall: KC[wall || base], top: KC[top], island: island && KC[island], islandTop: island && KC[islandTop || top], splash: KC[splash || 'splash'], tall: KC[tall || (base === 'oak' && wall === 'cream' ? 'cream' : base)] });
  const KITCHENS = {
    '1A': K('oak', 'cream', 'marble'), '1B': K('oak', 'navy', 'marble'), '1C': K('cream', 'cream', 'marble'), '1D': K('mint', 'mint', 'oakTop', 0, 0, 'darkMarble'),
    '1E': K('greige', 'greige', 'oakTop'), '1F': K('charcoal', 'charcoal', 'marble', 'charcoal'), '1G': K('greige', 'greige', 'marble', 'greige'),
    '2A': K('navy', 'navy', 'marble'), '2B': K('white', 'white', 'marble'), '2C': K('walnut', 'greige', 'marble'), '2D': K('oak', 'oak', 'oakTop'),
    '2E': K('charcoal', 'charcoal', 'oakTop'), '2F': K('sage', 'sage', 'marble', 'sage'), '2G': K('taupe', 'taupe', 'marble', 'taupe', 'oakTop'),
    '3A': K('greige', 'greige', 'oakTop'), '3B': K('oak', 'oak', 'marble'), '3C': K('oak', 'navy', 'marble'), '3D': K('sage', 'sage', 'oakTop'),
    '3E': K('white', 'white', 'oakTop'), '3F': K('walnut', 'walnut', 'marble', 'walnut'), '3G': K('charcoal', 'charcoal', 'marble', 'charcoal'),
    '4A': K('cream', 'cream', 'oakTop'), '4B': K('greige', 'greige', 'marble'), '4C': K('taupe', 'taupe', 'marble'), '4D': K('oak', 'cream', 'marble'),
    '4E': K('oak', 'navy', 'oakTop'), '4F': K('walnut', 'cream', 'marble', 'walnut'), '4G': K('white', 'white', 'marble', 'white')
  };
  const kitchenOf = (L, pos) => KITCHENS[L + 'ABCDEFG'[pos - 1]] || KITCHENS['4A'];
  // one material per colour, made on first use
  // all kitchen colours go into one vertex-coloured mesh per level (two: matt and gloss), so 27 designs cost two draw calls
  const KCUR = {}, KLIN = {};
  const kmat = (mats, hex, o) => { const k = o ? 'kcolG' : 'kcol'; KCUR[k] = hex; return k; };
  const klin = hex => KLIN[hex] || (KLIN[hex] = (c => [c.r, c.g, c.b])(new THREE.Color(hex).convertSRGBToLinear()));
  function makeMats() {
    return {
      ext: std('#ffffff', { map: graniteTex() }), brick: std('#ffffff', { map: brickTex() }), plaster: std('#e6e1d9'), sill: std('#dcd2c3'),
      pipe: std('#6d757c', { roughness: .5, metalness: .3 }), flue: std('#c9cfd3', { roughness: .25, metalness: .8 }), winframe: std('#7b3a2a', { roughness: .5 }), slate: std('#4d5359', { roughness: .8, side: THREE.DoubleSide }), lead: std('#6d7378', { roughness: .6 }), ward: std('#ece8e1', { roughness: .6 }), core: std('#e9e5de'), sep: std('#efebe4'), part: std('#f6f3ee'), slab: std('#a29d95'),
      wood: std('#d3bf9f', { roughness: .7 }), woodMuted: std('#d8d3cb'), tile: std('#d3dadd', { roughness: .5 }),
      carpet: std('#5d6873'), stone: std('#d4cec4'), lintel: std('#f3f0ea'),
      glass: std('#a9cbe0', { transparent: true, opacity: .26, roughness: .05, metalness: .1, depthWrite: false }),
      frame: std('#3b4148', { roughness: .5 }), leaf: std('#cfae84', { roughness: .6 }), fireLeaf: std('#a77d52', { roughness: .6 }),
      unit: std('#2f4c57', { roughness: .55 }), top: std('#9a6a3c', { roughness: .5 }), black: std('#16191c', { roughness: .3 }),
      steel: std('#b9c0c5', { roughness: .3, metalness: .6 }), white: std('#f8f7f4', { roughness: .35 }),
      sofa: std('#2f6f7a'), kcol: std('#ffffff', { vertexColors: true, roughness: .55 }), kcolG: std('#ffffff', { vertexColors: true, roughness: .32 }), led: std('#fff3d6', { emissive: '#ffe6b3', emissiveIntensity: .9, roughness: .4 }), furnWoodLight: std('#c49a6c', { roughness: .6 }), linen: std('#eeeae3'), throw: std('#c2601a'), furnWood: std('#4a2c22', { roughness: .7 }),
      chair: std('#2e3338', { roughness: .6 }), rug: std('#cbc3b6'), refuge: std('#2f6fb3', { roughness: .6 }),
      liftDoor: std('#aab2b8', { roughness: .3, metalness: .7 }), liftCar: std('#7d868d', { roughness: .4, metalness: .5 }),
      stair: std('#bfb7ab'), rail: std('#2a2f34', { roughness: .4, metalness: .4 }),
      flatsVest: std('#c2601a', { roughness: .7 }), officeVest: std('#5c7486', { roughness: .7 }),
      paving: std('#9d9a93'), road: std('#4c5156'), water: std('#2b4a60', { roughness: .2, metalness: .1 }), grass: std('#8a9a7b'),
      roof: std('#7b8086'), exitGreen: std('#1e9a52', { roughness: .5, emissive: '#0b5a2c', emissiveIntensity: .6 })
    };
  }

  /* ---------------- canvas textures ---------------- */
  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t;
  }
  function rep(t, w, h) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / w, 1 / h); return t; }
  // pink-buff granite ashlar of the Regent Quay front (renders, Nov 2026): 0.6 m blocks in 0.3 m courses
  function graniteTex() {
    return rep(canvasTex(512, 256, (g, w, h) => {
      g.fillStyle = '#cfb6a1'; g.fillRect(0, 0, w, h);
      let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
      for (let r = 0; r < 4; r++) for (let k = -1; k < 5; k++) { const x = k * 128 + (r % 2) * 64, y = r * 64, v = rnd() * 18 - 9;
        g.fillStyle = `rgb(${207 + v},${183 + v},${162 + v})`; g.fillRect(x + 2, y + 2, 124, 60); }
      for (let i = 0; i < 9000; i++) { const v = rnd(); g.fillStyle = v < .5 ? 'rgba(120,96,84,.18)' : 'rgba(255,245,235,.2)'; g.fillRect(rnd() * w, rnd() * h, 1.5, 1.5); }
      g.fillStyle = '#b9a18d'; for (let r = 0; r <= 4; r++) g.fillRect(0, r * 64 - 1, w, 2.5);
      for (let r = 0; r < 4; r++) for (let k = 0; k < 5; k++) g.fillRect(k * 128 + (r % 2) * 64 - 1, r * 64, 2.5, 64);
    }), 2.4, 1.2);
  }
  // buff brick of the rear and sides with a grey granite band at each floor (rear photo-render, Nov 2026)
  function brickTex() {
    return rep(canvasTex(512, 1024, (g, w, h) => {
      const py = h / H, cy = y => h - y * py;      // y in metres above the floor
      g.fillStyle = '#cdc1ab'; g.fillRect(0, 0, w, h);
      let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
      const course = .075, bw = .225 * w / 2;
      for (let c = 0; c * course < H; c++) { const y0 = c * course, off = (c % 2) * bw / 2;
        for (let x = -bw; x < w + bw; x += bw) { const v = rnd() * 22 - 11, t = rnd() * 8;
          g.fillStyle = `rgb(${183 + v + t},${168 + v},${142 + v - t})`; g.fillRect(x + off + 2, cy(y0 + course) + 2, bw - 3, course * py - 3); } }
      const b0 = 2.98, b1 = 3.22;                  // granite band just below the next floor
      g.fillStyle = '#8f8e8a'; g.fillRect(0, cy(b1), w, (b1 - b0) * py);
      for (let i = 0; i < 2500; i++) { g.fillStyle = rnd() < .5 ? 'rgba(60,60,60,.25)' : 'rgba(220,220,215,.25)'; g.fillRect(rnd() * w, cy(b1) + rnd() * (b1 - b0) * py, 1.5, 1.5); }
      g.fillStyle = '#7d7c78'; for (let x = 0; x < w; x += w / 3) g.fillRect(x, cy(b1), 2, (b1 - b0) * py);
    }), 2.0, H);
  }
  // neighbouring granite buildings: grey ashlar with a window per bay
  function neighbourTex() {
    return rep(canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#8e9093'; g.fillRect(0, 0, w, h);
      let s = 5; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
      for (let r = 0; r < 8; r++) for (let k = -1; k < 4; k++) { const v = rnd() * 24 - 12; g.fillStyle = `rgb(${142 + v},${144 + v},${148 + v})`; g.fillRect(k * 80 + (r % 2) * 40 + 1, r * 32 + 1, 78, 30); }
      g.fillStyle = '#2c3640'; g.fillRect(96, 60, 64, 120); g.fillStyle = '#5a6a78'; g.fillRect(100, 64, 56, 54); g.fillRect(100, 122, 56, 54);
      g.fillStyle = '#c9c6c0'; g.fillRect(90, 180, 76, 8);
    }), 3.0, 3.2);
  }
  function signTex(lines, bg, fg) {
    return canvasTex(512, 160, (g, w, h) => {
      g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '700 54px "Big Shoulders Display", Arial Narrow, sans-serif'; g.fillText(lines[0], w / 2, lines[1] ? 58 : h / 2);
      if (lines[1]) { g.font = '500 30px "Hanken Grotesk", Arial, sans-serif'; g.fillText(lines[1], w / 2, 116); }
    });
  }
  function exitTex() {
    return canvasTex(256, 128, (g, w, h) => {
      g.fillStyle = '#1e9a52'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff';
      g.font = '700 40px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('EXIT', 160, 66);
      g.lineWidth = 9; g.strokeStyle = '#fff'; g.lineCap = 'round';
      g.beginPath(); g.arc(62, 30, 9, 0, 7); g.fillStyle = '#fff'; g.fill();
      g.beginPath(); g.moveTo(60, 44); g.lineTo(52, 74); g.lineTo(70, 100); g.moveTo(52, 74); g.lineTo(34, 96); g.moveTo(58, 52); g.lineTo(82, 62); g.moveTo(58, 52); g.lineTo(36, 58); g.stroke();
    });
  }
  function wheelchairTex() {
    return canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#2f6fb3'; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineWidth = 14; g.lineCap = 'round';
      g.beginPath(); g.arc(118, 52, 16, 0, 7); g.fill();
      g.beginPath(); g.moveTo(112, 80); g.lineTo(112, 140); g.lineTo(168, 140); g.lineTo(190, 196); g.stroke();
      g.beginPath(); g.arc(118, 168, 46, -0.4, 4.2); g.stroke();
    });
  }
  function panoramaTex() {
    return canvasTex(4096, 512, (g, w, h) => {
      const sky = g.createLinearGradient(0, 0, 0, 300); sky.addColorStop(0, '#93aec2'); sky.addColorStop(1, '#e4e9ec');
      g.fillStyle = sky; g.fillRect(0, 0, w, h);
      // u = 0.5 faces -z (Regent Quay and the harbour)
      for (let i = 0; i < 70; i++) {
        const x = (i * 61) % w, bw = 50 + (i * 37) % 70, bh = 60 + (i * 53) % 120, u = x / w;
        if (u > .3 && u < .7) continue;
        g.fillStyle = i % 3 ? '#99a1a8' : '#8b939a'; g.fillRect(x, 330 - bh, bw, bh + 200);
        g.beginPath(); g.moveTo(x, 330 - bh); g.lineTo(x + bw / 2, 300 - bh); g.lineTo(x + bw, 330 - bh); g.fill();
        g.fillStyle = '#5d676f'; for (let r = 0; r < 4; r++) for (let k = 0; k < 3; k++) g.fillRect(x + 8 + k * (bw / 3.4), 345 - bh + r * 28, 9, 15);
      }
      const x0 = w * .3, x1 = w * .7;
      g.fillStyle = '#7f8a96'; g.beginPath(); g.moveTo(x0, 300); for (let x = x0; x <= x1; x += 40) g.lineTo(x, 286 - 14 * Math.sin(x / 210)); g.lineTo(x1, 330); g.lineTo(x0, 330); g.fill();
      const wat = g.createLinearGradient(0, 330, 0, 512); wat.addColorStop(0, '#46677f'); wat.addColorStop(1, '#1d3447');
      g.fillStyle = wat; g.fillRect(x0, 330, x1 - x0, 182);
      g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 2;
      for (let i = 0; i < 160; i++) { const y = 340 + (i * 53) % 160, x = x0 + (i * 137) % (x1 - x0); g.beginPath(); g.moveTo(x, y); g.lineTo(x + 30 + (i % 5) * 9, y); g.stroke(); }
      // supply vessels in the harbour
      [[x0 + 260, 1], [w * .5 - 120, 1.3], [x1 - 420, .9]].forEach(([sx, s]) => {
        g.fillStyle = '#d4572a'; g.beginPath(); g.moveTo(sx, 352); g.lineTo(sx + 300 * s, 352); g.lineTo(sx + 276 * s, 388); g.lineTo(sx + 18, 388); g.fill();
        g.fillStyle = '#f1efea'; g.fillRect(sx + 24, 352 - 52 * s, 100 * s, 52 * s); g.fillRect(sx + 40, 352 - 74 * s, 54 * s, 22 * s);
        g.fillStyle = '#2b3a46'; for (let k = 0; k < 5; k++) g.fillRect(sx + 32 + k * 18 * s, 352 - 42 * s, 10 * s, 8 * s);
      });
      g.fillStyle = '#7d858b'; g.fillRect(0, 470, w, 42);
    });
  }


  /* fourth floor: anything near the outside walls stops under the mansard slope */
  function edgeDist(x, z) {
    const P = M.outline; let best = 1e9;
    for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], dx = b[0] - a[0], dz = b[1] - a[1];
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
      if (i === 0) continue;   // the gable front of the wing is a full-height wall
      best = Math.min(best, Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz)); }
    return best;
  }
  const MIN = .75;  // mansard inset: steep slate face (LAS elevations, rear render)
  function slopeTop(x, z) { return EAVE + (TOPY - EAVE) * Math.min(1, Math.max(0, edgeDist(x, z) - .05) / MIN) - .04; }
  function capRect(b, r, y0, y1) {          // split a rect into short pieces, each no higher than the roof above it
    if (!M.outline) { b.rect(r, y0, y1); return; }
    const along = (r[2] - r[0]) >= (r[3] - r[1]), L = along ? r[2] - r[0] : r[3] - r[1], n = Math.max(1, Math.ceil(L / .25));
    for (let i = 0; i < n; i++) {
      const a = (along ? r[0] : r[1]) + L * i / n, c = (along ? r[0] : r[1]) + L * (i + 1) / n;
      const q = along ? [a, r[1], c, r[3]] : [r[0], a, r[2], c];
      const top = Math.min(y1, Math.min(slopeTop(q[0], q[1]), slopeTop(q[2], q[1]), slopeTop(q[0], q[3]), slopeTop(q[2], q[3])));
      if (top > y0 + .02) b.rect(q, y0, top);
    }
  }

  /* ---------------- level builder ---------------- */
  function levelKey(L) { return L === -1 ? 'basement' : L === 0 ? 'ground' : 'typ'; }
  const STAIR_HOLES_A = [[9.70, 8.05, 12.47, 11.2], [11.239, 7.29, 12.47, 8.05]];
  const STAIR_HOLE_B = [22.69, 21.36, 26.19, 24.16];

  function buildLevel(L, mats, opt) {
    opt = opt || {};
    const grp = new THREE.Group(); grp.userData.level = L;
    const y = L * H, key = levelKey(L);
    const top = L === 4 ? 4 * H + H : y + H;          // external walls run to the slab above
    const B = {}; const b0 = k => { const bx = (B[k] = B[k] || new Boxes(k === 'ext' && opt.facade !== false ? extClass : null)); if (k === 'kcol' || k === 'kcolG') bx.cur = klin(KCUR[k]); return bx; };
    const b = L === 4 && !opt.tour ? k => { const bx = b0(k); return { rect: (r, y0, y1) => capRect(bx, r, y0, y1), add: bx.add.bind(bx) }; } : b0;
    const D = key === 'typ' ? LV(L) : M[key];
    // slab with holes for stairs and lift
    let holes = [M.lift.shaft];
    if (L >= 1) holes = holes.concat(STAIR_HOLES_A);
    if (L >= 0) holes.push(STAIR_HOLE_B);
    subtract(M.slab[key === 'typ' ? 'typ' : key], holes).forEach(r => b('slab').rect(r, y - M.slabT, y));
    // walls
    const extTop = L === 4 ? EAVE : (key === 'typ' || L === 0 ? top : y + WH);
    (D.ext || []).forEach(r => b('ext').rect(r, y, extTop));
    (D.core || []).forEach(r => b('core').rect(r, y, y + WH));
    (D.sep || []).forEach(r => b('sep').rect(r, y, y + WH));
    (D.part || []).forEach(r => b('part').rect(r, y, y + WH));
    // windows: sill, head, glass, mullion
    if (L === 4) (D.win || []).forEach(r => b('ext').rect(r, y, EAVE));   // fourth floor: windows are dormers in the roof
    else (D.win || []).forEach(r => {
      const sill = L === -1 ? 1.9 : .85, head = L === -1 ? 2.6 : 2.45;
      b('ext').rect(r, y, y + sill); b('ext').rect(r, y + head, top);
      const along = (r[2] - r[0]) > (r[3] - r[1]);
      if (L >= 0) {   // stone sill and, on the Regent Quay ground floor, an arched head (front render)
        const cx = (r[0] + r[2]) / 2, cz = (r[1] + r[3]) / 2;
        const outLo = along ? !inOutline(cx, r[1] - .12) : !inOutline(r[0] - .12, cz);
        const o = along ? (outLo ? r[1] : r[3]) : (outLo ? r[0] : r[2]);
        const s0 = outLo ? o - .07 : o - .05, s1 = outLo ? o + .05 : o + .07;
        b('sill').rect(along ? [r[0] - .07, s0, r[2] + .07, s1] : [s0, r[1] - .07, s1, r[3] + .07], y + sill - .07, y + sill);
        if (L === 0 && along && outLo && cz < FRONT_Z + .5) {
          const wdt = r[2] - r[0], rr = wdt / 2, sh = new THREE.Shape();
          sh.moveTo(-rr, 0); sh.lineTo(-rr, rr); sh.lineTo(rr, rr); sh.lineTo(rr, 0); sh.absarc(0, 0, rr, 0, Math.PI, false);
          const sp = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: r[3] - r[1], bevelEnabled: false }), mats.ext);
          sp.position.set(cx - CX, y + head - rr, r[1] - CZ); grp.add(sp);
          const ar = new THREE.Mesh(new THREE.RingGeometry(rr - .06, rr, 20, 1, 0, Math.PI), mats.winframe);
          ar.position.set(cx - CX, y + head - rr, cz - CZ - .03); ar.material.side = THREE.DoubleSide; grp.add(ar);
        }
      }
      const g = along ? [r[0], (r[1] + r[3]) / 2 - .012, r[2], (r[1] + r[3]) / 2 + .012] : [(r[0] + r[2]) / 2 - .012, r[1], (r[0] + r[2]) / 2 + .012, r[3]];
      b('glass').rect(g, y + sill, y + head);
      b('winframe').rect(along ? [r[0], g[1] - .02, r[2], g[3] + .02] : [g[0] - .02, r[1], g[2] + .02, r[3]], y + sill, y + sill + .05);
      b('winframe').rect(along ? [r[0], g[1] - .02, r[2], g[3] + .02] : [g[0] - .02, r[1], g[2] + .02, r[3]], y + head - .06, y + head);
      b('winframe').rect(along ? [r[0], g[1] - .02, r[0] + .06, g[3] + .02] : [g[0] - .02, r[1], g[2] + .02, r[1] + .06], y + sill, y + head);
      b('winframe').rect(along ? [r[2] - .06, g[1] - .02, r[2], g[3] + .02] : [g[0] - .02, r[3] - .06, g[2] + .02, r[3]], y + sill, y + head);
      const mid = along ? (r[0] + r[2]) / 2 : (r[1] + r[3]) / 2;
      b('winframe').rect(along ? [mid - .03, g[1] - .02, mid + .03, g[3] + .02] : [g[0] - .02, mid - .03, g[2] + .02, mid + .03], y + sill, y + head);
    });
    // door heads
    (D.door || []).forEach(r => b('lintel').rect(r, y + 2.1, y + WH));
    // ground floor exits and entrances
    if (key === 'ground') {
      (D.exitdoors || []).forEach(r => { b('lintel').rect(r, y + 2.2, top); });
      D.entrances.forEach(e => {
        b(e.id === 'flats' ? 'flatsVest' : 'officeVest').rect(e.vest, y + .002, y + .03);
        b('lintel').rect(e.door, y + 2.3, y + 3.0);
        b(e.id === 'flats' ? 'flatsVest' : 'officeVest').rect([e.door[0], e.door[1] - .9, e.door[2], e.door[1] - .02], y + .002, y + .02);   // threshold mat outside
        b('frame').rect([e.door[0], e.door[1] - 1.1, e.door[2], e.door[1]], y + 2.85, y + 2.95);                                       // canopy
      });
    }
    if (opt.detail !== false) {
      if (key === 'typ') buildFlatsDetail(L, y, b, mats, grp, opt);
      if (key === 'ground') groundDetail(y, b);
    }
    for (const k in B) { const m = B[k].mesh(k === 'ext' && B[k].cls ? [mats.brick, mats.ext, mats.plaster] : mats[k]); if (m) { m.userData.kind = k; grp.add(m); } }
    // signage
    if (key === 'ground') {
      D.entrances.forEach(e => {
        const t = e.id === 'flats' ? signTex(['CROMARTY HOUSE', 'Flats 1A–4G · Lift · Stair A'], '#f3eee6', '#2b2b2b') : signTex(['OFFICES', 'Reception · Ground floor'], '#2f4252', '#fff');
        const s = new THREE.Mesh(new THREE.PlaneGeometry(1.6, .5), new THREE.MeshBasicMaterial({ map: t }));
        s.position.set((e.door[0] + e.door[2]) / 2 - CX, y + 3.25, e.door[1] - 1.0 - CZ); s.rotation.y = Math.PI; grp.add(s);
        const s2 = s.clone(); s2.position.z = e.door[1] - .02 - CZ; s2.position.y = y + 2.6; s2.scale.set(.7, .7, 1); grp.add(s2);
      });
      (D.exitdoors || []).forEach(r => addExitSign(grp, (r[0] + r[2]) / 2, y + 2.35, (r[1] + r[3]) / 2, Math.PI / 2, mats));
    }
    if (key === 'typ') {
      M.refuges.forEach(rf => {
        const p = new THREE.Mesh(new THREE.PlaneGeometry(rf.b[2] - rf.b[0], rf.b[3] - rf.b[1]), new THREE.MeshStandardMaterial({ map: grp.userData.wheelTex || (grp.userData.wheelTex = wheelchairTex()) }));
        p.rotation.x = -Math.PI / 2; p.position.set((rf.b[0] + rf.b[2]) / 2 - CX, y + .025, (rf.b[1] + rf.b[3]) / 2 - CZ); grp.add(p);
      });
      M.exits.typ.forEach(e => addExitSign(grp, e.x, y + 2.3, e.z, 0, mats));
    }
    if (key === 'ground') M.exits.ground.slice(1).forEach(e => addExitSign(grp, e.x, y + 2.3, e.z, 0, mats));
    // lift landing doors on every served level
    if (L >= M.lift.from && L <= M.lift.to) {
      const d = M.lift.door, z = d[1];
      const lb = new Boxes(); lb.add(d[0], y, z - .06, (d[0] + d[2]) / 2 - .005, y + 2.1, z + .02); lb.add((d[0] + d[2]) / 2 + .005, y, z - .06, d[2], y + 2.1, z + .02);
      grp.add(lb.mesh(mats.liftDoor));
      const fr = new Boxes(); fr.add(d[0] - .08, y, z - .08, d[0], y + 2.2, z + .03); fr.add(d[2], y, z - .08, d[2] + .08, y + 2.2, z + .03); fr.add(d[0] - .08, y + 2.1, z - .08, d[2] + .08, y + 2.2, z + .03);
      grp.add(fr.mesh(mats.frame));
    }
    return grp;
  }
  function addExitSign(grp, x, y, z, rot, mats) {
    const tex = grp.userData.exitTex || (grp.userData.exitTex = exitTex());
    const m = new THREE.Mesh(new THREE.BoxGeometry(.42, .21, .03), [mats.exitGreen, mats.exitGreen, mats.exitGreen, mats.exitGreen, new THREE.MeshBasicMaterial({ map: tex }), new THREE.MeshBasicMaterial({ map: tex })]);
    m.position.set(x - CX, y, z - CZ); m.rotation.y = rot; grp.add(m);
  }

  function groundDetail(y, b) {
    // office floor finish over the whole ground floor, vestibules already coloured
    subtract(M.slab.ground, [M.lift.shaft, STAIR_HOLE_B, ...M.ground.entrances.map(e => e.vest)]).forEach(r => b('carpet').rect(r, y + .001, y + .012));
  }

  function buildFlatsDetail(L, y, b, mats, grp, opt) {
    const T = LV(L);
    const focus = opt.focusFlat || 0;
    // floors
    const floorGroup = new THREE.Group(); floorGroup.userData.floors = true;
    for (const n in T.flatFloor) {
      const fb = new Boxes();
      subtract(T.flatFloor[n], STAIR_HOLES_A.concat([M.lift.shaft])).forEach(r => fb.rect(r, y + .001, y + .014));
      const mat = focus && +n !== focus ? mats.woodMuted : mats.wood;
      const m = fb.mesh(mat); if (m) { m.userData.flat = (L - 1) * FLATS_PER_FLOOR + (+n); m.userData.pos = +n; m.userData.level = L; floorGroup.add(m); }
    }
    grp.add(floorGroup); grp.userData.floorGroup = floorGroup;
    T.fin.tile.forEach(r => b('tile').rect(r, y + .002, y + .02));
    subtract(T.fin.carpet, STAIR_HOLES_A.concat([STAIR_HOLE_B, M.lift.shaft])).forEach(r => b('carpet').rect(r, y + .001, y + .012));
    subtract(T.fin.stone, STAIR_HOLES_A.concat([STAIR_HOLE_B, M.lift.shaft])).forEach(r => b('stone').rect(r, y + .001, y + .012));
    // door leaves, shown open as on the drawing
    T.leaves.forEach(l => {
      const [hx, hz, ex, ez] = l, dx = ex - hx, dz = ez - hz, len = Math.hypot(dx, dz), t = .045;
      const m = new THREE.Mesh(new THREE.BoxGeometry(len, 2.04, t), len > .86 ? mats.fireLeaf : mats.leaf);
      m.position.set((hx + ex) / 2 - CX, y + 1.02, (hz + ez) / 2 - CZ); m.rotation.y = -Math.atan2(dz, dx); grp.add(m);
    });
    // kitchens: layout from the architect's plans (runs, hob with oven below, sink, washer-dryer, fridge-freezer);
    // colours and fittings from each flat's kitchen design
    const frontOf = k => k.wall === 0 ? [k.b[3], 0, 1] : k.wall === 2 ? [k.b[1], 0, -1] : k.wall === 1 ? [k.b[0], 1, -1] : [k.b[2], 1, 1];   // [front line, along axis (0: x, 1: z), outward sign]
    const face = (k, a0, a1, t0, t1) => { const [f, ax, sg] = frontOf(k), u0 = Math.min(f + sg * t0, f + sg * t1), u1 = Math.max(f + sg * t0, f + sg * t1); return ax === 0 ? [a0, u0, a1, u1] : [u0, a0, u1, a1]; };
    const span = k => { const [, ax] = frontOf(k); return ax === 0 ? [k.b[0], k.b[2]] : [k.b[1], k.b[3]]; };
    const KIT = T.kit || [];
    const winOn = k => { const [a0, a1] = span(k), [, ax] = frontOf(k), back = k.wall === 0 ? k.b[1] : k.wall === 2 ? k.b[3] : k.wall === 1 ? k.b[2] : k.b[0];
      return T.win.filter(w => (ax === 0 ? (w[1] - .5 < back && w[3] + .5 > back) : (w[0] - .5 < back && w[2] + .5 > back)) && (ax === 0 ? w[2] > a0 && w[0] < a1 : w[3] > a0 && w[1] < a1))
        .map(w => ax === 0 ? [w[0] - .1, w[2] + .1] : [w[1] - .1, w[3] + .1]); };
    T.tops.forEach(k => {
      const r = k.b, KS = L >= 1 ? kitchenOf(L, k.flat) : null;
      const kb = KS ? kmat(mats, KS.base) : 'unit', kw = KS ? kmat(mats, KS.wall) : 'unit', kt = KS ? kmat(mats, KS.top, { roughness: .35 }) : 'top';
      const [a0, a1] = span(k), [, ax] = frontOf(k);
      b('black').rect(face(k, a0, a1, -.6, -.07), y, y + .1);                        // toe-kick
      b(kb).rect(face(k, a0, a1, -.6, 0), y + .1, y + .86);                          // base units
      b(kt).rect(face(k, a0 - (ax === 0 ? .01 : 0), a1, -.6, .02), y + .86, y + .9);  // worktop
      // wall units, except over windows and over the hob (a hood sits there)
      const hob = T.fix.find(f => f.flat === k.flat && f.t === 'hob' && f.r === k.wall && (ax === 0 ? f.x > a0 && f.x < a1 : f.z > a0 && f.z < a1));
      const gaps = winOn(k); let cut = [[a0, a1]];
      gaps.forEach(([g0, g1]) => { cut = cut.flatMap(([c0, c1]) => g1 <= c0 || g0 >= c1 ? [[c0, c1]] : [[c0, g0], [g1, c1]].filter(([p, q]) => q - p > .45)); });
      cut.forEach(([c0, c1]) => b(KS ? kmat(mats, KS.splash, { roughness: .3 }) : 'white').rect(face(k, c0, c1, -.6, -.58), y + .9, y + 1.45));   // splashback, not across windows
      cut.forEach(([c0, c1]) => { b(kw).rect(face(k, c0, c1, -.6, -.25), y + 1.45, y + 2.2); b('led').rect(face(k, c0, c1, -.32, -.27), y + 1.43, y + 1.45);
        const n = Math.max(1, Math.round((c1 - c0) / .5)); for (let i = 0; i < n; i++) { const c = c0 + (i + .5) * (c1 - c0) / n; b('black').rect(face(k, c - .1, c + .1, -.25, -.23), y + 1.5, y + 1.52); } });
      if (hob) { const hc = ax === 0 ? hob.x : hob.z;
        b('steel').rect(face(k, hc - .3, hc + .3, -.6, -.28), y + 1.36, y + 1.45);                       // hood under the wall units
        if (!cut.some(([c0, c1]) => hc > c0 && hc < c1)) b('steel').rect(face(k, hc - .15, hc + .15, -.6, -.4), y + 1.45, y + 2.2);
        b('black').rect(face(k, hc - .29, hc + .29, 0, .012), y + .16, y + .76); b('steel').rect(face(k, hc - .24, hc + .24, .012, .03), y + .7, y + .72); }   // oven below the hob
      // door handles on the base units, skipping the oven, washer and sink fronts
      const skip = [].concat(hob ? [[ax === 0 ? hob.x : hob.z]] : [], KIT.filter(q => q.flat === k.flat && q.t === 'washer' && q.wall === k.wall).map(q => [ax === 0 ? (q.b[0] + q.b[2]) / 2 : (q.b[1] + q.b[3]) / 2]));
      const n = Math.max(1, Math.round((a1 - a0) / .5));
      for (let i = 0; i < n; i++) { const c = a0 + (i + .5) * (a1 - a0) / n; if (skip.some(([q]) => Math.abs(q - c) < .3)) continue; b('black').rect(face(k, c - .1, c + .1, 0, .02), y + .76, y + .78); }
    });
    KIT.forEach(q => {
      const k = { b: q.b, wall: q.wall }, KS = L >= 1 ? kitchenOf(L, q.flat) : null, [a0, a1] = span(k), [f, ax, sg] = frontOf(k), c = (a0 + a1) / 2;
      if (q.t === 'tall') {     // fridge-freezer housing, full height, with the vent grille at the foot
        b(KS ? kmat(mats, KS.tall) : 'unit').rect(face(k, a0, a1, -.6, 0), y + .1, y + 2.2); b('black').rect(face(k, a0, a1, -.6, -.07), y, y + .1);
        b('steel').rect(face(k, a0 + .08, a1 - .08, 0, .01), y + .12, y + .2); b('black').rect(face(k, a0 + .04, a0 + .06, 0, .02), y + .9, y + 1.5);
        b('black').rect(face(k, a0 + .04, a0 + .06, 0, .02), y + 1.25, y + 1.27);
      } else {                  // washer-dryer: white front with a round steel-rimmed door
        b('white').rect(face(k, a0 + .02, a1 - .02, -.02, .005), y + .1, y + .84);
        const door = (rad, mat, t) => { const s2 = rad * .42, yc = y + .44;   // octagon from three blocks
          [[rad, s2], [s2, rad], [rad * .78, rad * .78]].forEach(([hw, hh]) => b(mat).rect(face(k, c - hw, c + hw, .005, .005 + t), yc - hh, yc + hh)); };
        door(.2, 'steel', .025); door(.15, 'black', .035);
      }
    });
    T.fix.forEach(f => fixture(f, y, b));
    T.furn.forEach(f => furniture(f, y, b, L, mats));
    T.ward.forEach(r => b('ward').rect(r, y, y + 2.2));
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
  function fixture(f, y, b) {
    const R = bbox(f);
    if (f.t === 'shower') {
      b('white').rect(R, y, y + .06);
      const long = f.w > f.d;  // glass screen along the open long side, opposite the wall
      const opp = { 0: 2, 2: 0, 1: 3, 3: 1 }[f.r];
      const s = sideRect(Object.assign({}, f, { r: opp }), .015, .0);
      if ((long && (opp === 0 || opp === 2)) || (!long && (opp === 1 || opp === 3))) b('glass').rect(s, y + .06, y + 2.0);
      const p = sideRect(f, .04); b('steel').rect([(p[0] + p[2]) / 2 - .03, (p[1] + p[3]) / 2 - .03, (p[0] + p[2]) / 2 + .03, (p[1] + p[3]) / 2 + .03], y + 1.9, y + 2.1);
    } else if (f.t === 'wc') {
      b('white').rect(sideRect(f, .17), y, y + .82);
      const pan = sideRect(f, Math.max(f.w, f.d) - .17, .17);
      const sh = .06; b('white').rect([pan[0] + sh, pan[1] + sh, pan[2] - sh, pan[3] - sh], y, y + .41);
    } else if (f.t === 'basin') {
      b('furnWood').rect(R, y + .3, y + .78); b('white').rect(R, y + .78, y + .86);
      const m = sideRect(f, .04); b('steel').rect([(m[0] + m[2]) / 2 - .02, (m[1] + m[3]) / 2 - .02, (m[0] + m[2]) / 2 + .02, (m[1] + m[3]) / 2 + .02], y + .86, y + 1.0);
      b('steel').rect(sideRect(f, .02), y + 1.05, y + 1.75);   // mirror cabinet face
    } else if (f.t === 'hob') {
      b('black').rect([R[0] + .03, R[1] + .03, R[2] - .03, R[3] - .03], y + .9, y + .912);
    } else if (f.t === 'sink') {
      b('steel').rect([R[0] + .02, R[1] + .02, R[2] - .02, R[3] - .02], y + .9, y + .908);
      const back = sideRect(f, .05, .03), cx = (back[0] + back[2]) / 2, cz = (back[1] + back[3]) / 2;   // tall tap at the back of the sink
      b('steel').rect([cx - .02, cz - .02, cx + .02, cz + .02], y + .9, y + 1.25);
      const sp = sideRect(f, .22, .03), scx = (sp[0] + sp[2]) / 2, scz = (sp[1] + sp[3]) / 2, al = f.r === 0 || f.r === 2;
      b('steel').rect(al ? [cx - .015, sp[1], cx + .015, sp[3]] : [sp[0], cz - .015, sp[2], cz + .015], y + 1.22, y + 1.25);
    }
  }
  function furniture(f, y, b, L, mats) {
    const R = bbox(f), t = f.t;
    if (t === 'island') {   // kitchen island of the F and G flats, in that flat's design
      const KS = kitchenOf(L, f.flat);
      b('black').rect([R[0] + .05, R[1] + .05, R[2] - .05, R[3] - .05], y, y + .1);
      b(kmat(mats, KS.island || KS.base)).rect(R, y + .1, y + .87);
      const ov = .25;   // worktop overhangs on the stool side for knee room
      b(kmat(mats, KS.islandTop || KS.top, { roughness: .35 })).rect([R[0] - (f.r === 3 ? ov : .03), R[1] - (f.r === 0 ? ov : .03), R[2] + (f.r === 1 ? ov : .03), R[3] + (f.r === 2 ? ov : .03)], y + .87, y + .91);
      return;
    }
    if (t === 'stool') {    // bar stool: black seat on oak legs
      const cx = f.x, cz = f.z;
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, c]) => b('furnWoodLight').rect([cx + a * .12 - .02, cz + c * .12 - .02, cx + a * .12 + .02, cz + c * .12 + .02], y, y + .62));
      b('black').rect([cx - .17, cz - .17, cx + .17, cz + .17], y + .62, y + .68); b('steel').rect([cx - .13, cz - .13, cx + .13, cz + .13], y + .25, y + .27);
      return;
    }
    if (t === 'bed2' || t === 'bed1') {
      b('furnWood').rect(R, y + .05, y + .3); b('linen').rect([R[0] + .02, R[1] + .02, R[2] - .02, R[3] - .02], y + .3, y + .52);
      b('furnWood').rect(sideRect(f, .07), y + .05, y + 1.05);
      const pl = sideRect(f, .38, .1), ins = .12;
      const across = f.r === 0 || f.r === 2;
      if (t === 'bed2') {
        if (across) { const m = (pl[0] + pl[2]) / 2; b('white').rect([pl[0] + ins, pl[1], m - .05, pl[3]], y + .52, y + .64); b('white').rect([m + .05, pl[1], pl[2] - ins, pl[3]], y + .52, y + .64); }
        else { const m = (pl[1] + pl[3]) / 2; b('white').rect([pl[0], pl[1] + ins, pl[2], m - .05], y + .52, y + .64); b('white').rect([pl[0], m + .05, pl[2], pl[3] - ins], y + .52, y + .64); }
      } else b('white').rect(across ? [pl[0] + .1, pl[1], pl[2] - .1, pl[3]] : [pl[0], pl[1] + .1, pl[2], pl[3] - .1], y + .52, y + .64);
      const opp = { 0: 2, 2: 0, 1: 3, 3: 1 }[f.r];
      b('throw').rect(sideRect(Object.assign({}, f, { r: opp }), .55, .05), y + .52, y + .56);
    } else if (t === 'bedside') {
      b('furnWood').rect([R[0] + .02, R[1] + .02, R[2] - .02, R[3] - .02], y, y + .52);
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
    } else if (t === 'tableR') {   // dining table for four, as drawn on the plans: table 1.2 x 0.8 with two chairs on each long side
      const along = true, cx = f.x, cz = f.z, lw = 1.2, dw = .8;   // every table on the plans is drawn long side east-west, chairs north and south
      const T0 = along ? [cx - lw / 2, cz - dw / 2, cx + lw / 2, cz + dw / 2] : [cx - dw / 2, cz - lw / 2, cx + dw / 2, cz + lw / 2];
      b('furnWood').rect(T0, y + .72, y + .76);
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([i, j]) => b('furnWood').rect([cx + i * ((along ? lw : dw) / 2 - .07) - .03, cz + j * ((along ? dw : lw) / 2 - .07) - .03, cx + i * ((along ? lw : dw) / 2 - .07) + .03, cz + j * ((along ? dw : lw) / 2 - .07) + .03], y, y + .72));
      [-.3, .3].forEach(o => [-1, 1].forEach(sd => {
        const px = along ? cx + o : cx + sd * (dw / 2 + .22), pz = along ? cz + sd * (dw / 2 + .22) : cz + o;
        b('chair').rect([px - .2, pz - .2, px + .2, pz + .2], y + .43, y + .48); b('chair').rect([px - .03, pz - .03, px + .03, pz + .03], y, y + .43);
        const bk = along ? [px - .2, pz + sd * .18 - .02, px + .2, pz + sd * .18 + .02] : [px + sd * .18 - .02, pz - .2, px + sd * .18 + .02, pz + .2];
        b('chair').rect(bk, y + .48, y + .85); }));
    } else if (t === 'table' || t === 'dining') {
      const cx = f.x, cz = f.z, w = Math.min(f.w, 1.3), d = Math.min(f.d, 1.3);
      if (t === 'dining') {
        const tw = Math.min(w, d) > 1.0 ? .8 : Math.min(w, d) - .45;
        b('furnWood').rect([cx - tw / 2 - .1, cz - tw / 2, cx + tw / 2 + .1, cz + tw / 2], y + .72, y + .76); b('furnWood').rect([cx - .05, cz - .05, cx + .05, cz + .05], y, y + .72);
        [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([i, j]) => { const px = cx + i * (tw / 2 + .32), pz = cz + j * (tw / 2 + .28); b('chair').rect([px - .2, pz - .2, px + .2, pz + .2], y + .43, y + .48); b('chair').rect([px - .03, pz - .03, px + .03, pz + .03], y, y + .43); });
      } else {
        b('furnWood').rect([cx - w / 2, cz - d / 2, cx + w / 2, cz + d / 2], y + .72, y + .76); b('furnWood').rect([cx - .05, cz - .05, cx + .05, cz + .05], y, y + .72);
      }
    } else if (t === 'chair') {
      b('chair').rect([R[0] + .03, R[1] + .03, R[2] - .03, R[3] - .03], y + .4, y + .46); b('chair').rect(sideRect(f, .06), y + .46, y + .85);
      b('chair').rect([f.x - .03, f.z - .03, f.x + .03, f.z + .03], y, y + .4);
    }
  }

  /* ---------------- stairs and lift ---------------- */
  function buildStairs(mats, maxLevel) {
    const g = new THREE.Group(), s = new Boxes(), rail = new Boxes(), sp = new Boxes();
    const A = M.stairs.A, rA = H / (A.risersR + A.risersL);
    for (let L = A.from; L < Math.min(A.to, maxLevel); L++) {
      const y0 = L * H;
      const runR = (A.zEnd - A.zLobbyR) / A.risersR;
      for (let i = 0; i < A.risersR; i++) { const top = y0 + (i + 1) * rA; s.add(A.right[0], Math.max(y0, top - .45), A.zLobbyR + i * runR, A.right[1], top, A.zLobbyR + (i + 1) * runR); }
      const yl = y0 + A.risersR * rA;
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(A.arc[2], A.arc[2], .22, 40, 1, false, -Math.PI / 2, Math.PI), mats.stair);
      disc.position.set(A.arc[0] - CX, yl - .11, A.arc[1] - CZ); g.add(disc);
      s.add(A.left[0], yl - .22, A.zEnd - .05, A.right[1], yl, A.zEnd + .02);
      const runL = (A.zEnd - A.zLobbyL) / A.risersL;
      for (let i = 0; i < A.risersL; i++) { const top = yl + (i + 1) * rA; s.add(A.left[0], Math.max(yl - .2, top - .45), A.zEnd - (i + 1) * runL, A.left[1], top, A.zEnd - i * runL); }
      rail.add(A.spine[0] - .04, y0 + .9, A.zLobbyR, A.spine[0], y0 + .95, A.zEnd);
    }
    sp.add(A.spine[0], A.from * H, 7.30, A.spine[1], Math.min(A.to, maxLevel) * H + WH, A.zEnd);
    const Bs = M.stairs.B, rB = H / (2 * Bs.risers), run = (Bs.flight[1] - Bs.flight[0]) / Bs.risers;
    for (let L = Bs.from; L < Math.min(Bs.to, maxLevel); L++) {
      const y0 = L * H;
      for (let i = 0; i < Bs.risers; i++) { const top = y0 + (i + 1) * rB; s.add(Bs.flight[1] - (i + 1) * run, Math.max(y0, top - .45), Bs.upper[0], Bs.flight[1] - i * run, top, Bs.upper[1]); }
      const yl = y0 + Bs.risers * rB;
      s.add(Bs.landing[0], yl - .22, Bs.upper[0], Bs.landing[1], yl, Bs.lower[1]);
      for (let i = 0; i < Bs.risers; i++) { const top = yl + (i + 1) * rB; s.add(Bs.flight[0] + i * run, Math.max(yl - .2, top - .45), Bs.lower[0], Bs.flight[0] + (i + 1) * run, top, Bs.lower[1]); }
    }
    sp.add(Bs.flight[0], Bs.from * H, Bs.spine[0], Bs.flight[1], Math.min(Bs.to, maxLevel) * H + WH, Bs.spine[1]);
    [s.mesh(mats.stair), rail.mesh(mats.rail), sp.mesh(mats.sep)].forEach(m => m && g.add(m));
    // lift car parked at the ground floor, shaft floor
    const L = M.lift.shaft, car = new Boxes();
    car.add(L[0] + .1, .02, L[1] + .12, L[2] - .1, .06, L[3] - .1); car.add(L[0] + .1, .06, L[3] - .16, L[2] - .1, 2.2, L[3] - .1);
    car.add(L[0] + .1, .06, L[1] + .12, L[0] + .16, 2.2, L[3] - .1); car.add(L[2] - .16, .06, L[1] + .12, L[2] - .1, 2.2, L[3] - .1); car.add(L[0] + .1, 2.2, L[1] + .12, L[2] - .1, 2.26, L[3] - .1);
    g.add(car.mesh(mats.liftCar));
    const pit = new Boxes(); pit.add(L[0], -1.2, L[1], L[2], -1.0, L[3]); g.add(pit.mesh(mats.slab));
    return g;
  }

  /* rear garden, parking and cycle yard from the landscaping plan CHRQ-2510-LS (astell associates, Oct 2025),
     scaled and rotated onto the building grid (north = +z, the rear of the building) */
  const SITE = {
    garden: [11.26, 25.31, 25.16, 38.58],
    beds: [[13.95, 37.03, 23.61, 38.58], [11.26, 27.38, 12.57, 37.03], [11.26, 37.03, 13.95, 38.58]],
    hedge: [[11.71, 25.31, 25.16, 25.95], [11.26, 25.31, 11.9, 27.38]],
    trees: [{ x: 16.54, z: 35.38, h: 2.4, k: 'cherry' }, { x: 20.61, z: 37.65, h: 2.3, k: 'rowan' }, { x: 13.5, z: 31.0, h: 2.3, k: 'rowan' },
      { x: 12.64, z: 37.65, h: 1.4, k: 'holly' }, { x: 18.68, z: 25.58, h: 1.4, k: 'holly' }],
    park: [25.16, 24.1, 32.4, 38.76], aisleX: 29.81,
    bays: [{ z0: 35.31, z1: 37.03, t: 'ev' }, { z0: 33.93, z1: 35.31, t: 'hatch' }, { z0: 31.51, z1: 33.93, t: 'dis' }, { z0: 30.31, z1: 31.51, t: 'hatch' }, { z0: 28.07, z1: 30.31, t: 'dis' }, { z0: 25.82, z1: 28.07, t: 'dis' }],
    cycle: [19.77, 20.46, 21.87, 24.39], bins: [11.67, 20.03, 18.11, 24.6],   // measured off LAS26001-14 (5000 mm bays for scale)
    neighbour: [0.85, 39.3, 24.12, 42.5]
  };
  window.CH_SITE = SITE;
  function buildSite(mats) {
    const g = new THREE.Group(), G = -.15;
    const pv = new Boxes(), road = new Boxes(), water = new Boxes(), lawn = new Boxes(), bed = new Boxes(), hedge = new Boxes(), asph = new Boxes(), line = new Boxes();
    pv.add(-25, G - .05, -4, 60, G, 47);                  // pavements, rear yard and shared area
    road.add(-25, G - .07, -13, 60, G - .02, -4);         // Regent Quay
    pv.add(-25, G - .05, -17, 60, G, -13);                // quayside
    water.add(-25, -1.6, -60, 60, -1.55, -17);            // Aberdeen Harbour
    lawn.rect(SITE.garden, G, G + .04);
    SITE.beds.forEach(r => bed.rect(r, G, G + .07));
    SITE.hedge.forEach(r => hedge.rect(r, G, G + .85));
    asph.rect(SITE.park, G, G + .02);
    // bay markings: lines between bays across the bay depth
    const P = SITE.park;
    SITE.bays.forEach(b => { line.add(P[0], G + .02, b.z0 - .04, SITE.aisleX, G + .03, b.z0 + .04); line.add(P[0], G + .02, b.z1 - .04, SITE.aisleX, G + .03, b.z1 + .04);
      if (b.t === 'hatch') for (let k = 0; k < 6; k++) { const x0 = P[0] + k * (SITE.aisleX - P[0]) / 6; line.add(x0, G + .02, (b.z0 + b.z1) / 2 - .04, x0 + .5, G + .03, (b.z0 + b.z1) / 2 + .04); } });
    line.add(SITE.aisleX - .05, G + .02, P[1], SITE.aisleX + .05, G + .03, P[3]);
    const mk = new Boxes(); for (let x = -24; x < 60; x += 4) mk.add(x, G - .015, -8.6, x + 2, G - .01, -8.4);
    [[pv, mats.paving], [road, mats.road], [water, mats.water], [lawn, mats.grass], [bed, std('#a88a63')], [hedge, std('#4f7a3c')], [asph, mats.road], [line, std('#f2efe8')], [mk, std('#e9e6df')]].forEach(([b, m]) => { const me = b.mesh(m); if (me) g.add(me); });
    // accessible bay symbols, EV bay and charger
    const wt = wheelchairTex();
    SITE.bays.forEach(b => {
      if (b.t === 'dis') { const pl = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), new THREE.MeshBasicMaterial({ map: wt })); pl.rotation.x = -Math.PI / 2; pl.position.set((P[0] + SITE.aisleX) / 2 - CX, G + .035, (b.z0 + b.z1) / 2 - CZ); g.add(pl); }
      if (b.t === 'ev') {
        const ev = new Boxes(); ev.add(P[0] + .1, G + .02, b.z0 + .1, SITE.aisleX - .1, G + .028, b.z1 - .1); g.add(ev.mesh(std('#2f8a5a')));
        const post = new Boxes(); post.add(P[0] + .15, G, (b.z0 + b.z1) / 2 - .2, P[0] + .45, G + 1.5, (b.z0 + b.z1) / 2 + .2); g.add(post.mesh(std('#e8ecef', { roughness: .4 })));
        const sc = new Boxes(); sc.add(P[0] + .44, G + 1.0, (b.z0 + b.z1) / 2 - .12, P[0] + .46, G + 1.3, (b.z0 + b.z1) / 2 + .12); g.add(sc.mesh(std('#1e9a52', { emissive: '#0b5a2c', emissiveIntensity: .5 })));
      }
    });
    // shrubs in the planting beds
    const shrubGeo = new THREE.SphereGeometry(.38, 10, 8), shrubMats = ['#6f8f4a', '#86a35a', '#a24c5c', '#5d7d42'].map(c => std(c));
    let n = 0;
    SITE.beds.forEach(r => { for (let x = r[0] + .4; x < r[2] - .2; x += .85) for (let z = r[1] + .4; z < r[3] - .2; z += .85) { const m = new THREE.Mesh(shrubGeo, shrubMats[n++ % 4]); m.position.set(x - CX, G + .3, z - CZ); m.scale.y = .8; g.add(m); } });
    // trees
    SITE.trees.forEach(t => {
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(.07, .1, t.h * .55, 8), std('#6b5240')); tr.position.set(t.x - CX, G + t.h * .27, t.z - CZ); g.add(tr);
      const col = t.k === 'holly' ? '#2f5a33' : t.k === 'cherry' ? '#7c9a52' : '#5f8a45';
      const cr = new THREE.Mesh(new THREE.SphereGeometry(t.k === 'holly' ? .55 : .95, 14, 10), std(col)); cr.position.set(t.x - CX, G + t.h * .75, t.z - CZ); if (t.k === 'holly') cr.scale.y = 1.4; g.add(cr);
      if (t.k === 'cherry') { const bl = new THREE.Mesh(new THREE.SphereGeometry(.6, 10, 8), std('#e9c9d2')); bl.position.set(t.x - CX + .35, G + t.h * .85, t.z - CZ - .2); g.add(bl); }
    });
    // cycle shelter for 10 bikes (5 hoops under a curved canopy) and two rows of recycling bins, from the rear garden plan
    const C = SITE.cycle, cs = new Boxes(), hoop = new Boxes();
    [C[0] + .05, C[2] - .1].forEach(x => { [C[1] + .05, C[3] - .1].forEach(z => cs.add(x, G, z, x + .05, G + 2.0, z + .05)); });
    for (let i = 0; i < 5; i++) { const z = C[1] + .5 + i * (C[3] - C[1] - 1) / 4; hoop.add(C[0] + .45, G, z - .02, C[0] + .5, G + .8, z + .02); hoop.add(C[0] + 1.15, G, z - .02, C[0] + 1.2, G + .8, z + .02); hoop.add(C[0] + .45, G + .76, z - .02, C[0] + 1.2, G + .8, z + .02); }
    g.add(cs.mesh(mats.rail)); g.add(hoop.mesh(std('#9aa3a9', { metalness: .5, roughness: .4 })));
    const canopy = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, C[3] - C[1], 20, 1, true, 0, Math.PI), std('#b9cbd6', { transparent: true, opacity: .45, side: THREE.DoubleSide, depthWrite: false }));
    canopy.rotation.x = Math.PI / 2; canopy.rotation.z = Math.PI / 2; canopy.scale.set(.8, 1, .45);
    canopy.position.set((C[0] + C[2]) / 2 - CX, G + 1.95, (C[1] + C[3]) / 2 - CZ); g.add(canopy);
    const binCols = ['#5b6066', '#5b6066', '#2f63b5', '#e06a1b'];
    [[20.03, 21.0], [23.64, 24.6]].forEach(([z0, z1]) => {
      binCols.forEach((c, i) => { const x0 = 11.67 + i * 1.47, bb = new Boxes(); bb.add(x0, G + .15, z0, x0 + 1.3, G + 1.32, z1); bb.add(x0 - .02, G + 1.32, z0 - .03, x0 + 1.32, G + 1.4, z1 + .03); g.add(bb.mesh(std(c, { roughness: .6 }))); });
      const fw = new Boxes(); fw.add(17.63, G, z0 + .2, 18.11, G + .95, z1 - .2); g.add(fw.mesh(std('#4f5459')));
    });
    // neighbouring building beyond the north boundary (context only)
    const nb = new Boxes(); nb.rect([SITE.neighbour[0], SITE.neighbour[1], SITE.neighbour[2], SITE.neighbour[1] + .25], G, G + 1.8); g.add(nb.mesh(std('#b7b2aa')));   // north boundary wall
    // Sugarhouse Lane (west) and Water Lane (east) with double yellow lines, as in the renders, and the granite neighbours
    const ln = new Boxes(), yl = new Boxes();
    [[-5.6, -1.1], [34.4, 38.6]].forEach(([x0, x1]) => { ln.add(x0, G - .04, -4, x1, G + .005, 47); [x0 + .15, x0 + .3, x1 - .3, x1 - .15].forEach(x => yl.add(x - .05, G + .006, -4, x + .05, G + .012, 47)); });
    [-4.3, -4.45].forEach(z => yl.add(-25, G - .015, z - .05, 60, G - .01, z + .05));
    g.add(ln.mesh(mats.road)); g.add(yl.mesh(std('#e2b52a', { roughness: .6 })));
    // each neighbour is its own group so the viewer can hide one that stands between the camera and the building
    const nt = std('#ffffff', { map: neighbourTex() }); g.userData.neighbours = [];
    [[-22, -3.5, -7, 22, 18.5], [-22, 22, -7, 46, 12], [40, -3.5, 56, 17, 13], [41, 19, 56, 46, 8.5], [0.4, 27.8, 11.0, 39.2, 6.5]].forEach(([x0, z0, x1, z1, h]) => {
      const nw = new Boxes(), nr = new Boxes(), ng = new THREE.Group();
      nw.add(x0, G, z0, x1, G + h, z1); nr.add(x0 + .2, G + h, z0 + .2, x1 - .2, G + h + .25, z1 - .2);
      ng.add(nw.mesh(nt)); ng.add(nr.mesh(mats.slate)); ng.userData.box = new THREE.Box3(new THREE.Vector3(x0 - CX - .5, G, z0 - CZ - .5), new THREE.Vector3(x1 - CX + .5, G + h + .5, z1 - CZ + .5));
      g.add(ng); g.userData.neighbours.push(ng); });
    const wall = new Boxes(); wall.add(39.4, G, 17, 40, G + 2.4, 46); g.add(wall.mesh(nt));
    // bollards along the quay edge
    const bl = new Boxes(); for (let x = -22; x < 60; x += 3.2) bl.add(x, G, -16.6, x + .25, G + .5, -16.35);
    g.add(bl.mesh(mats.frame));
    return g;
  }
  /* mansard roof from the elevations LAS26001-15/16 Rev A: the fourth floor sits in a slate mansard with dormers on the
     street and side faces, rooflights at the back, a stone gable over the Sugarhouse Lane wing and two chimney stacks */
  function quadMesh(quads, mat) {
    const p = [];
    quads.forEach(q => { const [a, b, c, d] = q.map(v => [v[0] - CX, v[1], v[2] - CZ]); p.push(...a, ...b, ...c, ...a, ...c, ...d); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals();
    return new THREE.Mesh(g, mat);
  }
  function roof(mats, inside) {
    const g = new THREE.Group(), P = M.outline, n = P.length, IN = MIN;
    // inset per edge: 0 on the gable front of the wing (edge 0)
    const d = P.map((_, i) => i === 0 ? 0 : IN);
    let area = 0; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
    const sgn = area > 0 ? 1 : -1;
    const nrm = P.map((a, i) => { const b = P[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); return [-dz / l * sgn, dx / l * sgn]; });
    const Q = P.map((a, i) => { const j = (i - 1 + n) % n; return [a[0] + nrm[j][0] * d[j] + nrm[i][0] * d[i], a[1] + nrm[j][1] * d[j] + nrm[i][1] * d[i]]; });
    const quads = [];
    for (let i = 0; i < n; i++) { const k = (i + 1) % n; quads.push([[P[i][0], EAVE, P[i][1]], [P[k][0], EAVE, P[k][1]], [Q[k][0], TOPY, Q[k][1]], [Q[i][0], TOPY, Q[i][1]]]); }
    if (!inside) g.add(quadMesh(quads, mats.slate));
    const sh = new THREE.Shape(Q.map(q => new THREE.Vector2(q[0] - CX, -(q[1] - CZ))));
    const top = new THREE.Mesh(new THREE.ShapeGeometry(sh), mats.lead); top.rotation.x = -Math.PI / 2; top.position.y = TOPY; g.add(top);
    // eaves cornice
    const cn = new Boxes();
    for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n], o = .14, x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), z0 = Math.min(a[1], b[1]), z1 = Math.max(a[1], b[1]);
      cn.add(x0 - (x0 === x1 ? o : 0) - .05, EAVE - .18, z0 - (z0 === z1 ? o : 0) - .05, x1 + (x0 === x1 ? o : 0) + .05, EAVE, z1 + (z0 === z1 ? o : 0) + .05); }
    g.add(cn.mesh(mats.ext));
    // windows set in the slate face at every fourth-floor window (front, sides and rear, per LAS26001 elevations)
    const T = LV(4), db = new Boxes(), dc = new Boxes(), dg = new Boxes(), df = new Boxes(), rl = [];
    const edgeOf = (cx, cz) => { let best = -1, bd = .9; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n];
      const t = Math.max(0, Math.min(1, ((cx - a[0]) * (b[0] - a[0]) + (cz - a[1]) * (b[1] - a[1])) / ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 || 1)));
      const dd = Math.hypot(cx - (a[0] + t * (b[0] - a[0])), cz - (a[1] + t * (b[1] - a[1]))); if (dd < bd) { bd = dd; best = i; } } return best; };
    const zMax = Math.max(...P.map(p => p[1]));
    if (inside) {   // walk-through: plastered inner face of the mansard with the window openings
      const wl = new Boxes(), gl = new Boxes(), fr = new Boxes(), byE = P.map(() => []), y0 = EAVE + .25, y1 = EAVE + 2.15;
      T.win.forEach(w => { const e = edgeOf((w[0] + w[2]) / 2, (w[1] + w[3]) / 2); if (e < 0) return;
        byE[e].push(Math.abs(nrm[e][1]) > .5 ? [w[0] - .1, w[2] + .1] : [w[1] - .1, w[3] + .1]); });
      for (let i = 0; i < n; i++) {
        const a = P[i], b = P[(i + 1) % n], along = Math.abs(a[1] - b[1]) < 1e-6, nn = along ? nrm[i][1] : nrm[i][0];
        const pl = (along ? a[1] : a[0]) + nn * (Math.min(d[i], .3) + .1), lo = Math.min(along ? a[0] : a[1], along ? b[0] : b[1]) - .6, hi = Math.max(along ? a[0] : a[1], along ? b[0] : b[1]) + .6;
        const rr = (u0, u1, t0, t1) => along ? [u0, pl + t0, u1, pl + t1] : [pl + t0, u0, pl + t1, u1];
        let cur = lo; byE[i].sort((p, q) => p[0] - q[0]).forEach(([s0, s1]) => {
          wl.rect(rr(cur, s0, -.06, .06), EAVE - .3, TOPY); wl.rect(rr(s0, s1, -.06, .06), EAVE - .3, y0); wl.rect(rr(s0, s1, -.06, .06), y1, TOPY);
          gl.rect(rr(s0, s1, -.01, .01), y0, y1);
          fr.rect(rr(s0, s1, -.04, .04), y0, y0 + .06); fr.rect(rr(s0, s1, -.04, .04), y1 - .06, y1);
          fr.rect(rr(s0, s0 + .06, -.04, .04), y0, y1); fr.rect(rr(s1 - .06, s1, -.04, .04), y0, y1); fr.rect(rr((s0 + s1) / 2 - .03, (s0 + s1) / 2 + .03, -.04, .04), y0, y1);
          cur = s1; });
        wl.rect(rr(cur, hi, -.06, .06), EAVE - .3, TOPY);
      }
      [[wl, mats.ext], [gl, mats.glass], [fr, mats.winframe]].forEach(([b, m]) => { const me = b.mesh(m); if (me) g.add(me); });
      return g;
    }
    T.win.forEach(w => {
      const cx = (w[0] + w[2]) / 2, cz = (w[1] + w[3]) / 2, e = edgeOf(cx, cz); if (e <= 0) return;
      const [nx, nz] = nrm[e], along = Math.abs(nz) > .5, half = (along ? w[2] - w[0] : w[3] - w[1]) / 2 + .1;
      const a = P[e], face = along ? a[1] : a[0];               // wall line
      const y0 = EAVE + .25, y1 = EAVE + 2.15;
      if (!(along && nz > 0 && face < FRONT_Z + .5)) { rl.push({ cx: along ? cx : face, cz: along ? face : cz, nx, nz, half }); return; }   // not the street front: flush window in the slope
      const f0 = face - (along ? nz : nx) * .06, f1 = face + (along ? nz : nx) * (IN + .12);
      const r = along ? [cx - half - .12, Math.min(f0, f1), cx + half + .12, Math.max(f0, f1)] : [Math.min(f0, f1), cz - half - .12, Math.max(f0, f1), cz + half + .12];
      db.rect(r, y0, y1 + .2);                                              // dormer body (slate cheeks)
      const fr = along ? [cx - half - .12, f0 - .06, cx + half + .12, f0 + .06] : [f0 - .06, cz - half - .12, f0 + .06, cz + half + .12];
      { const t = .12, [a0, b0, a1, b1] = fr;                               // stone surround: a border, so the glass reads as glass
        dc.rect(fr, y1 + .05, y1 + .3); dc.rect(fr, y0 - .05, y0 + .07);
        dc.rect(along ? [a0, b0, a0 + t, b1] : [a0, b0, a1, b0 + t], y0, y1 + .3); dc.rect(along ? [a1 - t, b0, a1, b1] : [a0, b1 - t, a1, b1], y0, y1 + .3);
        dg.rect(along ? [a0 + t, b0 + .02, a1 - t, b0 + .03] : [a0 + .02, b0 + t, a0 + .03, b1 - t], y0 + .07, y1 + .05); }
      const gl = along ? [cx - half + .06, f0 - .08, cx + half - .06, f0 - .07] : [f0 - .08, cz - half + .06, f0 - .07, cz + half - .06];
      dg.rect(gl, y0 + .12, y1 - .05);
      const fm = along ? [cx - half + .03, f0 - .1, cx + half - .03, f0 - .06] : [f0 - .1, cz - half + .03, f0 - .06, cz + half - .03];
      df.rect(fm, y0 + .1, y0 + .15); df.rect(fm, y1 - .08, y1 - .03);
      df.rect(along ? [cx - .03, fm[1], cx + .03, fm[3]] : [fm[0], cz - .03, fm[2], cz + .03], y0 + .12, y1 - .05);
      db.rect(along ? [cx - half - .2, Math.min(f0, f1) - .05, cx + half + .2, Math.max(f0, f1)] : [Math.min(f0, f1) - .05, cz - half - .2, Math.max(f0, f1), cz + half + .2], y1 + .2, y1 + .32);   // lead top
    });
    [[db, mats.slate], [dc, mats.ext], [dg, mats.glass], [df, mats.winframe]].forEach(([b, m]) => { const me = b.mesh(m); if (me) g.add(me); });
    const slope = Math.atan2(TOPY - EAVE, IN);
    const slopeLen = Math.hypot(TOPY - EAVE, IN);
    rl.forEach(o => {
      const yc = EAVE + 1.3, back = IN * (yc - EAVE) / (TOPY - EAVE), hl = 1.45 * slopeLen / (TOPY - EAVE);
      const mk = (w, hh, t, out, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, hh, t), mat);
        const ph = Math.atan2(IN, TOPY - EAVE), nO = new THREE.Vector3(-o.nx * Math.cos(ph), Math.sin(ph), -o.nz * Math.cos(ph));   // outward normal of the slate face
        m.position.set(o.cx + o.nx * back - CX, yc, o.cz + o.nz * back - CZ).addScaledVector(nO, out);
        m.lookAt(m.position.clone().add(nO)); g.add(m); };
      mk(o.half * 2 + .06, hl + .1, .08, .02, mats.frame);
      mk(o.half * 2 - .1, hl - .06, .02, .07, std('#55687a', { roughness: .15, metalness: .3 }));
    });
    // guard rail round the flat roof (rear render), downpipes, and the stainless flue on the Water Lane wing
    const rail = new Boxes(), m = Q.length;
    for (let i = 0; i < m; i++) { const a = Q[i], b = Q[(i + 1) % m], L = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.round(L / 1.6));
      for (let j = 0; j <= k; j++) { const x = a[0] + (b[0] - a[0]) * j / k, z = a[1] + (b[1] - a[1]) * j / k; rail.add(x - .02, TOPY, z - .02, x + .02, TOPY + 1.0, z + .02); }
      rail.add(Math.min(a[0], b[0]) - .02, TOPY + .96, Math.min(a[1], b[1]) - .02, Math.max(a[0], b[0]) + .02, TOPY + 1.0, Math.max(a[1], b[1]) + .02); }
    g.add(rail.mesh(mats.rail));
    const dp = new Boxes(), T1 = LV(1), byE = P.map(() => []);
    T1.win.forEach(w => { const e = edgeOf((w[0] + w[2]) / 2, (w[1] + w[3]) / 2); if (e < 0) return; const al = Math.abs(nrm[e][1]) > .5; byE[e].push(al ? [w[0], w[2]] : [w[1], w[3]]); });
    byE.forEach((ws, e) => { if (ws.length < 3) return; ws.sort((p, q) => p[0] - q[0]);
      const gaps = ws.slice(1).map((w, i) => [w[0] - ws[i][1], (w[0] + ws[i][1]) / 2]), med = gaps.map(x => x[0]).sort((p, q) => p - q)[gaps.length >> 1];
      const a = P[e], al = Math.abs(nrm[e][1]) > .5, f = (al ? a[1] : a[0]) - (al ? nrm[e][1] : nrm[e][0]) * .1;
      gaps.filter(x => x[0] > med * 1.35 + .1).forEach(([, c]) => dp.add(al ? c - .05 : f - .05, -.15, al ? f - .05 : c - .05, al ? c + .05 : f + .05, EAVE, al ? f + .05 : c + .05)); });
    g.add(dp.mesh(mats.pipe));
    const fl = new THREE.Mesh(new THREE.CylinderGeometry(.13, .13, TOPY + 2.6, 14), mats.flue); fl.position.set(32.15 - CX, (TOPY + 2.6) / 2 - .15, zMax + .22 - CZ); g.add(fl);
    // stone gable over the Sugarhouse Lane wing (front of the wing, edge 0)
    const a0 = P[0], a1 = P[1], gx0 = Math.min(a0[0], a1[0]), gx1 = Math.max(a0[0], a1[0]), gz = a0[1], mid = (gx0 + gx1) / 2;
    const tri = new THREE.Shape([new THREE.Vector2(gx0 - CX, EAVE - .2), new THREE.Vector2(gx1 - CX, EAVE - .2), new THREE.Vector2(mid - CX, APEX)]);
    const gm = new THREE.Mesh(new THREE.ExtrudeGeometry(tri, { depth: .4, bevelEnabled: false }), mats.ext); gm.position.z = gz - .18 - CZ; g.add(gm);
    const ridge = (x0, x1, y0, y1, z0, z1) => [[x0, y0, z0], [x0, y0, z1], [x1, y1, z1], [x1, y1, z0]];
    const hw = (gx1 - gx0) / 2 * (APEX - TOPY) / (APEX - EAVE + .2) + .05;
    g.add(quadMesh([ridge(mid - hw, mid, TOPY, APEX - .05, gz + .2, gz + 2.6), ridge(mid + hw, mid, TOPY, APEX - .05, gz + 2.6, gz + .2)], mats.slate));
    const cp = new Boxes(); cp.add(mid - .2, APEX - .15, gz - .05, mid + .2, APEX + .15, gz + .5); g.add(cp.mesh(mats.ext));
    // chimney stacks between the wing and the main front
    const ch = new Boxes(); ch.add(7.55, EAVE, 4.6, 8.15, APEX + .2, 5.7); ch.add(11.35, EAVE, 4.6, 11.95, APEX + .2, 5.7); g.add(ch.mesh(mats.ext));
    const pots = new Boxes(); [7.85, 11.65].forEach(x => pots.add(x - .12, APEX + .2, 5.0, x + .12, APEX + .55, 5.25)); g.add(pots.mesh(std('#a2603f')));
    // lift overrun
    const lm = new Boxes(); lm.add(M.lift.shaft[0] - .2, TOPY, M.lift.shaft[1] - .2, M.lift.shaft[2] + .2, TOPY + 1.2, M.lift.shaft[3] + .2); g.add(lm.mesh(mats.lead));
    return g;
  }

  /* ---------------- viewer ---------------- */
  function Viewer(host, opts) {
    this.host = host; this.opts = opts = opts || {}; this.mode = opts.mode || 'building'; this.spin = opts.spin !== false;
    const W0 = host.clientWidth || 800, H0 = host.clientHeight || 500;
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    this.dpr = Math.min(2, window.devicePixelRatio || 1); this.ft = 16.7; this.slowN = 0; r.setPixelRatio(this.dpr); r.setSize(W0, H0); r.outputEncoding = THREE.sRGBEncoding;
    host.appendChild(r.domElement); r.domElement.style.touchAction = 'none';
    r.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; if (opts.onLost) setTimeout(() => opts.onLost(), 50); }, false);
    const sc = this.scene = new THREE.Scene();
    sc.background = new THREE.Color(opts.bg || '#dfe6ea');
    this.cam = new THREE.PerspectiveCamera(this.mode === 'tour' ? 76 : 40, W0 / H0, .05, 600);
    const mats = this.mats = makeMats();
    if (this.mode !== 'building') { mats.ext.map = null; mats.ext.color.set('#dcd7cf').convertSRGBToLinear(); mats.brick = mats.plaster = mats.ext; }
    sc.add(this.hemi = new THREE.HemisphereLight(0xf6f2ea, 0x6d655a, this.mode === 'tour' ? .72 : .85));
    const sun = this.sun = new THREE.DirectionalLight(0xfff4e2, .62); sun.position.set(-30, 60, -40); sc.add(sun); sc.add(sun.target);
    const fill = this.fill = new THREE.DirectionalLight(0xdfe8f0, .25); fill.position.set(30, 25, 40); sc.add(fill);
    this.bg0 = opts.bg || '#dfe6ea';
    if (this.mode !== 'tour') {
      r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
      sun.castShadow = true; const sz = (window.innerWidth < 700 ? 1024 : 2048); sun.shadow.mapSize.set(sz, sz);
      const c = sun.shadow.camera; const ext = this.mode === 'building' ? 48 : 30; c.left = -ext; c.right = ext; c.top = ext; c.bottom = -ext; c.near = 1; c.far = 220; sun.shadow.bias = -.0004; sun.shadow.normalBias = .02;
    }
    this.labels = document.createElement('div'); this.labels.className = 'v3-labels'; host.appendChild(this.labels);
    this.anchors = [];
    this.levels = {};
    if (this.mode === 'building') this.initBuilding();
    else this.initFloor();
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
    for (let L = -1; L <= 4; L++) { const g = buildLevel(L, mats, {}); this.levels[L] = g; sc.add(g); }
    sc.add(this.stairs = buildStairs(mats, 4));
    sc.add(this.roof = roof(mats));
    this.target = new THREE.Vector3(0, 6, 4); this.theta = -2.5; this.phi = 1.05; this.rad = 66; this.minR = 14; this.maxR = 120;
    this.setFloor('all');
  };
  Viewer.prototype.setFloor = function (f) {
    this.floor = f;
    for (const L in this.levels) this.levels[L].visible = f === 'all' || +L <= f;
    this.roof.visible = f === 'all';
    this.site.visible = f !== -1;
    // stairs: hide flights above the cut
    this.stairs.visible = true;
    if (this.stairsCut) { this.scene.remove(this.stairsCut); this.stairsCut = null; }
    if (f !== 'all') { this.scene.remove(this.stairs); this.stairsCut = buildStairs(this.mats, f); this.scene.add(this.stairsCut); this.stairsCut.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } }); }
    else if (!this.stairs.parent) this.scene.add(this.stairs);
    const y = f === 'all' ? 6 : f * H + 1;
    this.targetGoal = new THREE.Vector3(0, y, f === 'all' || f === 0 ? 5 : 0);
    this.radGoal = f === 'all' ? 66 : 46; this.phiGoal = f === 'all' ? 1.08 : .78;
    this.setAnchors();
    this.idle = 0;
  };
  /* sun position over Aberdeen (57.15 N, 2.09 W) for a summer or winter day; plan north is +z, east is -x */
  Viewer.prototype.setTime = function (hour, season) { this.dirty = true;
    this.hour = hour; this.season = season = season || this.season || 'summer';
    const N = season === 'winter' ? 355 : 172, lat = 57.147 * Math.PI / 180;
    const decl = 23.44 * Math.PI / 180 * Math.sin(2 * Math.PI * (284 + N) / 365);
    const solar = hour - (season === 'summer' ? 1 : 0) - .14, HA = (solar - 12) * 15 * Math.PI / 180;
    const sinAlt = Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(HA), alt = Math.asin(sinAlt);
    const az = Math.atan2(Math.sin(HA), Math.cos(HA) * Math.sin(lat) - Math.tan(decl) * Math.cos(lat)) + Math.PI;
    const dir = new THREE.Vector3(-Math.cos(alt) * Math.sin(az), Math.sin(alt), Math.cos(alt) * Math.cos(az));
    this.sunAlt = alt * 180 / Math.PI; this.sunAz = az * 180 / Math.PI;
    const day = Math.max(0, Math.min(1, (this.sunAlt + 4) / 14));          // 0 night … 1 full day
    const lowSun = Math.max(0, 1 - Math.abs(this.sunAlt - 6) / 10) * day;   // warm light near sunrise/sunset
    const tgt = this.target ? this.target.clone() : new THREE.Vector3();
    this.sun.position.copy(tgt).addScaledVector(dir.y > 0 ? dir : new THREE.Vector3(dir.x, .05, dir.z).normalize(), 110);
    this.sun.target.position.copy(tgt); this.sun.target.updateMatrixWorld();
    this.sun.intensity = .78 * day * (this.mode === 'tour' ? .35 : 1); this.sun.color.setHSL(.09, .2 + .5 * lowSun, .9 - .15 * lowSun);
    this.sun.visible = day > .02;
    this.fill.intensity = .1 + .18 * day;
    this.hemi.intensity = this.mode === 'tour' ? .5 + .2 * day : .22 + .63 * day;
    if (this.mode === 'tour') this.hemi.color.set(day < .5 ? '#ffe2b8' : '#f6f2ea');   // warm lamps after dark
    const night = new THREE.Color('#162030'), dusk = new THREE.Color('#e7c7a6'), base = new THREE.Color(this.bg0);
    const bgc = night.clone().lerp(base, day).lerp(dusk, lowSun * .55);
    this.scene.background = bgc;
    const g = this.mats.glass; g.emissive = g.emissive || new THREE.Color(); g.emissive.set('#ffbe6b').convertSRGBToLinear(); const outside = this.mode !== 'tour'; g.emissiveIntensity = outside ? 1.4 * (1 - day) : 0; g.opacity = outside ? .26 + .5 * (1 - day) : .26;
    if (this.pano) this.pano.material.color.setRGB(.08 + .92 * day, .1 + .9 * day, .16 + .84 * day).lerp(new THREE.Color(1, .82, .66), lowSun * .5);
    this.mats.exitGreen.emissiveIntensity = .6 + 1.2 * (1 - day);
    return { alt: this.sunAlt, az: this.sunAz };
  };
  /* interior finish presets */
  const STYLES = {
    oak: { wood: '#d3bf9f', part: '#f6f3ee', sep: '#efebe4', sofa: '#2f6f7a', unit: '#2f4c57', top: '#9a6a3c', furnWood: '#4a2c22', throw: '#c2601a' },
    walnut: { wood: '#6e4a32', part: '#ede7dd', sep: '#e6dfd4', sofa: '#2f3b45', unit: '#2f3438', top: '#d8d2c8', furnWood: '#4a3224', throw: '#b08a4a' },
    scandi: { wood: '#dccaa9', part: '#fbfaf7', sep: '#f5f3ee', sofa: '#a7b0b3', unit: '#ffffff', top: '#c3c8cc', furnWood: '#c9ad85', throw: '#7d9a8a' }
  };
  Viewer.prototype.setStyle = function (name) { this.dirty = true;
    const st = STYLES[name]; if (!st) return; this.styleName = name;
    for (const k in st) if (this.mats[k]) this.mats[k].color.set(st[k]).convertSRGBToLinear();
  };
  Viewer.prototype.setSpin = function (on) { this.spin = !!on; this.idle = on ? 9999 : 0; };
  Viewer.prototype.showRear = function () {
    this.setFloor(0); this.thetaGoal = .35; this.phiGoal = .9; this.radGoal = 40; this.targetGoal = new THREE.Vector3(18 - CX, 0, 30 - CZ);
  };
  Viewer.prototype.setAnchors = function () {
    const f = this.floor, A = [];
    const add = (x, y, z, t, k) => A.push({ p: new THREE.Vector3(x - CX, y, z - CZ), t, k });
    if (f === 0) {
      const G = 1.2;
      add(18.2, G + .6, 32.0, 'Shared garden', 'room'); add(27.5, G, 36.2, 'EV charging', 'flats');
      add(27.5, G, 29.5, 'Accessible parking ×3', 'core'); add(19.15, 2.6, 22.75, 'Cycle shelter (10 bikes)', 'room'); add(13.2, 1.9, 22.55, 'Recycling and bins', 'room');
    }
    if (f === 'all' || f === 0) {
      M.ground.entrances.forEach(e => add((e.door[0] + e.door[2]) / 2, 3.45, e.door[1] - 1.6, e.name, e.id));
    }
    if (f !== 'all') {
      const y = f * H + 2.4;
      add((M.lift.shaft[0] + M.lift.shaft[2]) / 2, y, (M.lift.shaft[1] + M.lift.shaft[3]) / 2, 'Lift', 'core');
      add(11.1, y, 9.2, 'Stair A', 'core'); add(25.1, y, 22.8, 'Stair B (escape)', 'exit');
      if (f >= 1) {
        M.refuges.forEach(r => add((r.b[0] + r.b[2]) / 2, f * H + .6, (r.b[1] + r.b[3]) / 2, 'Refuge', 'core'));
        M.exits.typ.slice(0, 2).forEach(e => add(e.x, f * H + 2.6, e.z, 'Exit', 'exit'));
        LV(f).rooms.filter(r => r.name === 'Lounge').forEach(r => add(r.x, f * H + 1.4, r.z, 'Flat ' + f + LETTERS[r.flat - 1], 'flat'));
      }
      if (f === 0) {
        M.ground.rooms.forEach(r => add(r.x, 1.4, r.z, r.name, r.name.startsWith('Exit') ? 'exit' : 'room'));
        add(21.2, 2.3, 22.4, 'Final fire exit', 'exit');
      }
      if (f === -1) M.basement.rooms.forEach(r => add(r.x, -H + 1.4, r.z, r.name, 'room'));
    }
    this.anchors = A; this.labels.innerHTML = ''; this.occluders = null;
    A.forEach(a => { const d = document.createElement('span'); d.className = 'v3-tag v3-' + a.k; d.textContent = a.t; this.labels.appendChild(d); a.el = d; });
  };
  Viewer.prototype.initFloor = function () {
    const sc = this.scene, mats = this.mats, o = this.opts, L = o.level || 1, host = this.host;
    const lv = buildLevel(L, mats, { focusFlat: this.mode === 'floor' ? o.pos : 0, tour: this.mode === 'tour' });
    sc.add(lv); this.levels[L] = lv;
    // the storey below as a solid base so the slab reads from outside
    const st = buildStairs(mats, L); sc.add(st);
    const pos = o.pos, T = LV(L), rooms = T.rooms.filter(r => r.flat === pos);
    const fl = FL(L).find(f => f.n === pos), bb = fl.bbox;
    const cx = (bb[0] + bb[2]) / 2 - CX, cz = (bb[1] + bb[3]) / 2 - CZ;
    if (this.mode === 'floor') {
      sc.add(buildSite(mats));
      this.target = new THREE.Vector3(cx, L * H + .5, cz); this.theta = Math.atan2(cx, cz) + .3; this.phi = .58;
      this.rad = Math.max(bb[2] - bb[0], bb[3] - bb[1]) * .95 + 7; this.minR = 5; this.maxR = 70;
      this.anchors = rooms.filter(r => r.name !== 'Hall' || true).map(r => ({ p: new THREE.Vector3(r.x - CX, L * H + 1.3, r.z - CZ), t: r.name, k: 'room' }));
      this.labels.innerHTML = ''; this.anchors.forEach(a => { const d = document.createElement('span'); d.className = 'v3-tag v3-room'; d.textContent = a.t; this.labels.appendChild(d); a.el = d; });
    } else {
      // walk-through: ceilings over this flat, warm lights in each room, distant panorama
      const c = new Boxes(); T.flatFloor[pos].forEach(r => c.rect(r, L * H + 2.7, L * H + 2.74));
      if (L === 4) sc.add(roof(mats, true));
      sc.add(c.mesh(std('#f1eee8', { side: THREE.DoubleSide, emissive: '#d9d4cc', emissiveIntensity: .45 })));
      // three room lamps that follow the visitor to the nearest rooms (a lamp per room made every pixel work out 7 lights)
      this.lamps = [0, 1, 2].map(() => { const p = new THREE.PointLight(0xfff0dc, .32, 6.5, 1.8); p.position.set(0, -50, 0); sc.add(p); return p; });
      const pano = new THREE.Mesh(new THREE.CylinderGeometry(160, 160, 120, 64, 1, true), new THREE.MeshBasicMaterial({ map: panoramaTex(), side: THREE.BackSide, fog: false }));
      pano.material.map.wrapS = THREE.RepeatWrapping; pano.material.map.repeat.x = -1; pano.position.y = L * H + 20 - (L - 1) * 3; sc.add(pano); this.pano = pano;
      sc.add(buildSite(mats));
      sc.background = new THREE.Color('#e4e9ec');
      this.eyeY = L * H + 1.6; this.yaw = 0; this.pitch = -.05; this.L = L;
      this.T = T; this.pos = pos; this.rooms = rooms; this.walls = [].concat(T.ext, T.core, T.sep, T.part, T.tops.map(t => t.b), (T.kit || []).map(q => q.b), T.ward);
      this.walls = this.walls.concat(T.win.map(w => [w[0] + .12, w[1] + .12, w[2] - .12, w[3] - .12]).filter(w => w[2] > w[0] && w[3] > w[1]));
      this.furnBoxes = T.furn.concat(T.fix.filter(f => f.t !== 'hob' && f.t !== 'sink')).map(f => { const k = f.t === 'dining' ? .5 : 1; return [f.x - f.w / 2 * k, f.z - f.d / 2 * k, f.x + f.w / 2 * k, f.z + f.d / 2 * k]; });
      this.cam.position.set(0, this.eyeY, 0);
      this.floorPlane = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshBasicMaterial({ visible: false }));
      this.floorPlane.rotation.x = -Math.PI / 2; this.floorPlane.position.y = L * H; sc.add(this.floorPlane);
      this.buildGrid();
      // start in the lounge, looking across the room (the hall start used to face an open door leaf)
      const start = rooms.find(r => r.name === 'Lounge') || rooms.find(r => r.name === 'Hall') || rooms[0];
      const v0 = this.roomView(start);
      this.pos3 = new THREE.Vector3(v0.x - CX, this.eyeY, v0.z - CZ); this.goal = this.pos3.clone();
      this.yaw = v0.yaw; this.pitch = v0.pitch; this.cam.position.copy(this.pos3);
      this.fadeEl = document.createElement('div'); this.fadeEl.className = 'v3-fade'; host.appendChild(this.fadeEl);
    }
  };
  Viewer.prototype.blocked = function (x, z, rad, wallsOnly) {
    rad = rad || .22;
    for (const r of this.walls) if (x > r[0] - rad && x < r[2] + rad && z > r[1] - rad && z < r[3] + rad) return true;
    if (!wallsOnly && this.furnBoxes) for (const r of this.furnBoxes) if (x > r[0] - rad * .6 && x < r[2] + rad * .6 && z > r[1] - rad * .6 && z < r[3] + rad * .6) return true;
    return false;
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
    // look across the room towards the farthest window that can be seen from here, else the most open direction
    let best = null, bd = 0;
    for (const w of (this.T || M.typ).win) {
      const wx = (w[0] + w[2]) / 2, wz = (w[1] + w[3]) / 2, d = Math.hypot(wx - x, wz - z);
      if (d > 8 || d < 1.2) continue;
      let ok = true;
      for (let t = .1; t < d - .5; t += .1) { if (this.blocked(x + (wx - x) * t / d, z + (wz - z) * t / d, .03, true)) { ok = false; break; } }
      if (ok && d > bd) { bd = d; best = Math.atan2(-(wx - x), -(wz - z)); }
    }
    return best == null ? this.bestYaw(x, z) : best;
  };
  Viewer.prototype.bestYaw = function (x, z) {
    const ray = a => { const dx = -Math.sin(a), dz = -Math.cos(a); let d = 0; while (d < 12 && !this.blocked(x + dx * d, z + dz * d, .05, true)) d += .1; return d; };
    let best = 0, bl = -1;
    for (let k = 0; k < 36; k++) {
      const a = k / 36 * Math.PI * 2; let sum = 0;
      for (const o of [-.5, -.25, 0, .25, .5]) sum += Math.min(ray(a + o), 7);
      if (sum > bl) { bl = sum; best = a; }
    }
    return best;
  };
  // where to stand in a room and which way to face: look at what the room is for, from a point inside it with all of it in view
  const ROOM_ITEMS = { Kitchen: ['tops', 'island'], Lounge: ['sofa', 'sofaL', 'coffee', 'unit'], Dining: ['tableR', 'dining', 'table', 'island'],
    'Bedroom 1': ['bed2', 'bed1'], 'Bedroom 2': ['bed2', 'bed1'], 'Bedroom': ['bed2', 'bed1'], 'Shower room': ['shower', 'wc', 'basin'] };
  Viewer.prototype.roomView = function (r) {
    const T = this.T, pos = this.pos, rooms = this.rooms.filter(q => q.name !== 'Hall');
    const nearestRoom = (x, z) => { let b = null, bd = 1e9; for (const q of this.rooms) { const d = Math.hypot(q.x - x, q.z - z); if (d < bd) { bd = d; b = q; } } return b; };
    const want = ROOM_ITEMS[r.name];
    if (!want) {   // hall: from a spot in the hall, look along its longest clear line, not into an open door leaf
      const segX = (ax, az, bx, bz, cx2, cz2, dx2, dz2) => { const d = (bx - ax) * (dz2 - cz2) - (bz - az) * (dx2 - cx2); if (Math.abs(d) < 1e-9) return false;
        const u = ((cx2 - ax) * (dz2 - cz2) - (cz2 - az) * (dx2 - cx2)) / d, v = ((cx2 - ax) * (bz - az) - (cz2 - az) * (bx - ax)) / d; return u > 0 && u < 1 && v > 0 && v < 1; };
      const leaves = (T.leaves || []).map(l => [l[0], l[1], l[2], l[3]]);
      const ray = (x, z, a) => { const dx = -Math.sin(a), dz = -Math.cos(a); let d = 0; while (d < 6 && !this.blocked(x + dx * d, z + dz * d, .05, true)) d += .1;
        for (const l of leaves) if (segX(x, z, x + dx * d, z + dz * d, l[0], l[1], l[2], l[3])) { let lo = 0, hi = d; for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; if (segX(x, z, x + dx * m, z + dz * m, l[0], l[1], l[2], l[3])) hi = m; else lo = m; } d = lo; }
        return d; };
      let hb = null, hs = -1;
      for (const rad of [0, .5, .9, 1.3]) for (let k = 0; k < (rad ? 24 : 1); k++) { const a0 = k / 24 * Math.PI * 2, x = r.x + Math.cos(a0) * rad, z = r.z + Math.sin(a0) * rad;
        if (this.blocked(x, z, .3) || nearestRoom(x, z) !== r) continue;
        for (let j = 0; j < 36; j++) { const a = j / 36 * Math.PI * 2, sc = Math.min(ray(x, z, a), 5) + .5 * Math.min(ray(x, z, a - .35), 4) + .5 * Math.min(ray(x, z, a + .35), 4);
          if (sc > hs) { hs = sc; hb = [x, z, a]; } } }
      if (!hb) { const [hx, hz] = this.nearestFree(r.x, r.z); return { x: hx, z: hz, yaw: this.bestYaw(hx, hz), pitch: -.08 }; }
      return { x: hb[0], z: hb[1], yaw: hb[2], pitch: -.1 };
    }
    let pts = [];
    if (want.includes('tops')) T.tops.filter(t => t.flat === pos).forEach(t => pts.push([(t.b[0] + t.b[2]) / 2, (t.b[1] + t.b[3]) / 2]));
    T.furn.concat(T.fix).filter(f => f.flat === pos && want.includes(f.t)).forEach(f => {
      const own = want.includes('tops') || nearestRoom(f.x, f.z) === r || rooms.filter(q => q.name === r.name).length === 0;
      if (own || /Bedroom|Shower/.test(r.name) && Math.hypot(f.x - r.x, f.z - r.z) < 2.6) pts.push([f.x, f.z]); });
    if (/Bedroom|Shower/.test(r.name)) pts = pts.filter(p => Math.hypot(p[0] - r.x, p[1] - r.z) < 2.6);
    if (!pts.length) pts = [[r.x, r.z]];
    const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length, cz = pts.reduce((a, p) => a + p[1], 0) / pts.length;
    const inFlat = (x, z) => (T.flatFloor[pos] || []).some(q => x > q[0] && x < q[2] && z > q[1] && z < q[3]);
    const clear = (x, z) => { const d = Math.hypot(cx - x, cz - z); for (let t = .2; t < d - .7; t += .1) if (this.blocked(x + (cx - x) * t / d, z + (cz - z) * t / d, .03, true)) return false; return true; };
    const open = /Kitchen|Lounge|Dining/.test(r.name), small = /Shower/.test(r.name);
    const radii = small ? [1.3, 1.1, 1.5, .9] : open ? [3.0, 2.7, 3.3, 2.4, 3.6, 2.1, 1.8] : [2.4, 2.1, 2.7, 1.8, 1.5];
    const seen = (x, z) => pts.filter(p => { const d = Math.hypot(p[0] - x, p[1] - z); for (let t = .3; t < d - .5; t += .1) if (this.blocked(x + (p[0] - x) * t / d, z + (p[1] - z) * t / d, .03, true)) return false; return true; }).length / pts.length;
    let best = null, bs = -1e9;
    if (r.name === 'Kitchen') {   // like the kitchen designs: stand square-on to the longest run, about three metres back
      const runs = T.tops.filter(t => t.flat === pos).map(t => ({ t, len: Math.max(t.b[2] - t.b[0], t.b[3] - t.b[1]) })).sort((p, q) => q.len - p.len);
      const k = runs[0] && runs[0].t;
      if (k) { const mx = (k.b[0] + k.b[2]) / 2, mz = (k.b[1] + k.b[3]) / 2, n = { 0: [0, 1], 2: [0, -1], 1: [-1, 0], 3: [1, 0] }[k.wall];
        for (const dist of [3.2, 2.9, 3.5, 2.6, 3.8, 4.1, 2.3]) for (const off of [0, .4, -.4, .8, -.8, 1.2, -1.2]) {
          const x = mx + n[0] * dist + n[1] * off, z = mz + n[1] * dist + n[0] * off;
          if (!inFlat(x, z) || this.blocked(x, z, .3) || !clear(x, z)) continue;
          const sc = seen(x, z) - Math.abs(off) * .08 - Math.abs(dist - 3.2) * .05; if (seen(x, z) > .7 && sc > bs) { bs = sc; best = [x, z]; } }
        if (best) { const [px, pz] = best, tx = (mx + cx) / 2, tz = (mz + cz) / 2; return { x: px, z: pz, yaw: Math.atan2(-(tx - px), -(tz - pz)), pitch: -.2 }; }
      }
    }
    for (const room of [.5, .3]) {   // keep half a metre from walls if possible
      radii.forEach((rad, ri) => { for (let k = 0; k < 48; k++) {
        const a = k / 48 * Math.PI * 2, x = cx + Math.cos(a) * rad, z = cz + Math.sin(a) * rad;
        if (!inFlat(x, z) || this.blocked(x, z, room) || !clear(x, z)) continue;
        const nr = nearestRoom(x, z), inside = nr === r || (open && /Kitchen|Lounge|Dining/.test(nr.name));
        if (!inside) continue;
        const sc = seen(x, z) * 4 - ri * .15 + (nr === r ? .5 : 0);
        if (sc > bs) { bs = sc; best = [x, z]; } } });
      if (best) break;
    }
    if (!best) best = this.nearestFree(r.x, r.z);
    const [px, pz] = best;
    return { x: px, z: pz, yaw: Math.atan2(-(cx - px), -(cz - pz)), pitch: /Kitchen|Shower/.test(r.name) ? -.22 : -.12 };
  };
  Viewer.prototype.goRoom = function (i) {
    const r = this.rooms[i]; if (!r) return;
    const v = this.roomView(r), px = v.x, pz = v.z, yaw = v.yaw, f = this.fadeEl;
    const jump = () => { this.pos3.set(px - CX, this.eyeY, pz - CZ); this.goal = this.pos3.clone(); this.path = null; this.yaw = yaw; this.yawGoal = null; this.pitch = v.pitch; this.idle = 0; };
    if (!f) return jump();
    f.style.opacity = 1; setTimeout(() => { jump(); f.style.opacity = 0; }, 220);
  };
  Viewer.prototype.buildGrid = function () {
    const fl = FL(this.opts.level || 1).find(f => f.n === this.opts.pos).bbox, c = .15;
    const g = this.grid = { x0: fl[0] - 2, z0: fl[1] - 2, c, nx: Math.ceil((fl[2] - fl[0] + 4) / c), nz: Math.ceil((fl[3] - fl[1] + 4) / c) };
    g.free = new Uint8Array(g.nx * g.nz);
    for (let j = 0; j < g.nz; j++) for (let i = 0; i < g.nx; i++) g.free[j * g.nx + i] = this.blocked(g.x0 + (i + .5) * c, g.z0 + (j + .5) * c, .2) ? 0 : 1;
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
    if (this.mode !== 'building' || this.floor === 'all' || this.floor < 1) return null;
    const lv = this.levels[this.floor]; if (!lv.userData.floorGroup) return null;
    const hit = this.pick(e).intersectObjects(lv.userData.floorGroup.children)[0];
    return hit ? hit.object : null;
  };
  Viewer.prototype.hover = function (e) {
    const o = this.flatAt(e);
    if (this.hovered && this.hovered !== o) { this.hovered.material = this.mats.wood; }
    if (o) { if (!this.hoverMat) this.hoverMat = std('#d9874a', { roughness: .7 }); o.material = this.hoverMat; }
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
  Viewer.prototype.resize = function () { this.dirty = true;
    const w = this.host.clientWidth, h = this.host.clientHeight; if (!w || !h) return;
    this.renderer.setSize(w, h); this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
  };
  Viewer.prototype.loop = function (now) {
    if (this.dead) return; this.raf = requestAnimationFrame(this.loop); if (this.paused || this.lost) return; this.idle++;
    const cam = this.cam;
    // keep dragging smooth on any graphics chip: if frames come slowly while the view is moving, draw at a lower resolution
    if (now && this.lastNow && this.drawnLast) { const dt = now - this.lastNow; if (dt < 250) this.ft = this.ft * .9 + dt * .1;
      if (this.ft > 26 && this.dpr > 1) { if (++this.slowN > 20) { this.dpr = Math.max(1, this.dpr - .25); this.renderer.setPixelRatio(this.dpr); this.slowN = 0; this.ft = 16.7; } } else this.slowN = 0; }
    this.lastNow = now;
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
      if (this.lamps && this.rooms && (this.idle % 15 === 1 || !this.lampsSet)) {   // lamps in the three rooms nearest the visitor
        const x = this.pos3.x + CX, z = this.pos3.z + CZ;
        this.rooms.map(r => [r, Math.hypot(r.x - x, r.z - z)]).sort((a, b) => a[1] - b[1]).slice(0, 3).forEach(([r], i) => this.lamps[i].position.set(r.x - CX, this.L * H + 2.4, r.z - CZ));
        this.lampsSet = true; this.dirty = true; }
      // nothing moved: skip the redraw so the graphics chip is idle and ready when you drag
      const sig = this.pos3.x.toFixed(3) + ',' + this.pos3.z.toFixed(3) + ',' + this.yaw.toFixed(4) + ',' + this.pitch.toFixed(4) + ',' + cam.aspect.toFixed(3);
      if (sig === this.lastSig && !this.dirty && this.idle % 30 !== 0) { this.drawnLast = false; return; }
      this.lastSig = sig; this.dirty = false;
    } else {
      if (this.targetGoal) { this.target.lerp(this.targetGoal, .08); if (this.target.distanceTo(this.targetGoal) < .01) this.targetGoal = null; }
      if (this.radGoal) { this.rad += (this.radGoal - this.rad) * .08; if (Math.abs(this.radGoal - this.rad) < .05) this.radGoal = null; }
      if (this.thetaGoal != null) { let d = this.thetaGoal - this.theta; d = Math.atan2(Math.sin(d), Math.cos(d)); this.theta += d * .06; if (Math.abs(d) < .002) this.thetaGoal = null; }
      if (this.phiGoal) { this.phi += (this.phiGoal - this.phi) * .08; if (Math.abs(this.phiGoal - this.phi) < .002) this.phiGoal = null; }
      if (this.idle > 220 && !this.opts.still && this.spin) this.theta += .0016;
      const fit = Math.max(1, Math.min(1.9, 1.3 / (cam.aspect || 1))), R = this.rad * fit;   // pull back on tall, narrow screens so the whole building fits
      cam.position.set(this.target.x + R * Math.sin(this.phi) * Math.sin(this.theta), this.target.y + R * Math.cos(this.phi), this.target.z + R * Math.sin(this.phi) * Math.cos(this.theta));
      const nbs = this.site && this.site.userData.neighbours;
      if (nbs) { const ray = this._ray || (this._ray = new THREE.Ray()), d = this.target.clone().sub(cam.position), len = d.length(), hit = new THREE.Vector3();
        ray.set(cam.position, d.normalize());
        const showNb = window.CH_SURROUNDINGS !== false; nbs.forEach(n => { const b = n.userData.box; n.visible = showNb && !(b.containsPoint(cam.position) || (ray.intersectBox(b, hit) && hit.distanceTo(cam.position) < len)); }); }
      cam.lookAt(this.target);
    }
    this.renderer.render(this.scene, cam); this.drawnLast = true;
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
  window.CH3D = { Viewer, M, CX, CZ };
})();
