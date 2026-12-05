S = '/home/claude/cromarty-house-homes/constitution-street/tools/viewer-src/'
t = open(S + 'tail.js').read()

def cut(t, start, end, new):
    a = t.index(start); b = t.index(end, a + 1)
    return t[:a] + new + t[b:]

t = t.replace("""  const flatBox = n => { let b = [1e9, 1e9, -1e9, -1e9]; for (const L in LV) (LV[L].flatFloor[n] || []).forEach(s => s.o.forEach(([x, z]) => { b = [Math.min(b[0], x), Math.min(b[1], z), Math.max(b[2], x), Math.max(b[3], z)]; })); return b; };""",
"""  const flatBox = n => { let b = [1e9, 1e9, -1e9, -1e9]; for (const L in LV) (LV[L].unitFloor[n] || []).forEach(s => s.o.forEach(([x, z]) => { b = [Math.min(b[0], x), Math.min(b[1], z), Math.max(b[2], x), Math.max(b[3], z)]; })); return b; };""")
t = t.replace("""  const flatLabel = n => 'Flat ' + ((M.flats.find(f => f.n === n) || {}).label || n);""", """  const flatLabel = n => 'Room ' + n;""")
t = t.replace("sc.background = new THREE.Color(opts.bg || '#e9e5ec');", "sc.background = new THREE.Color(opts.bg || '#e6ebe9');")
t = t.replace("this.bg0 = opts.bg || '#e9e5ec';", "this.bg0 = opts.bg || '#e6ebe9';")

t = cut(t, "  Viewer.prototype.initBuilding = function () {", "  /* sun over Aberdeen", """  Viewer.prototype.initBuilding = function () {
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
""")
t = t.replace("/* sun over Aberdeen (57.15 N); M.north is the bearing of -z */", "/* sun over Oldham (53.54 N); M.north is the bearing of -z */")
t = t.replace("const N = season === 'winter' ? 355 : 172, lat = 57.15 * Math.PI / 180;", "const N = season === 'winter' ? 355 : 172, lat = 53.54 * Math.PI / 180;")
t = t.replace("""  Viewer.prototype.showRear = function () {
    this.setFloor('all'); this.thetaGoal = Math.PI - .5; this.phiGoal = 1.15; this.radGoal = 40; this.targetGoal = new THREE.Vector3(0, 5, 0);""", """  Viewer.prototype.showRear = function () {
    this.setFloor('all'); this.thetaGoal = Math.PI - .55; this.phiGoal = 1.15; this.radGoal = 36; this.targetGoal = new THREE.Vector3(0, 5, -1);""")

t = cut(t, "  Viewer.prototype.setAnchors = function () {", "  Viewer.prototype.initFloor = function () {", """  Viewer.prototype.setAnchors = function () {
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
""")

t = cut(t, "  Viewer.prototype.initFloor = function () {", "  /* walk-through collision", """  Viewer.prototype.initFloor = function () {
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
""")

t = cut(t, "  Viewer.prototype.buildGrid = function (L, pos) {", "  Viewer.prototype.blocked = function", """  Viewer.prototype.buildGrid = function (L, pos) {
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
""")

t = cut(t, "  Viewer.prototype.goRoom = function (i) {", "    let [px, pz] = this.nearestFree(r.x, r.z);", """  Viewer.prototype.goRoom = function (i, instant) {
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
""")
t = t.replace("""    if (!f) return jump();
    f.style.opacity = 1; setTimeout(() => { jump(); f.style.opacity = 0; }, 220);
  };""", """    if (!f || instant) return jump();
    f.style.opacity = 1; setTimeout(() => { jump(); f.style.opacity = 0; }, 220);
  };""")
t = t.replace("const yaw = r.name === 'Hall' ? this.bestYaw(px, pz) : this.viewYaw(px, pz), f = this.fadeEl;", "const yaw = /Hall|Landing|Stair/.test(r.name) ? this.bestYaw(px, pz) : this.viewYaw(px, pz), f = this.fadeEl;")
open('/home/claude/oldham/src/tail.js', 'w').write(t)

r = open(S + 'rest.js').read()
r = r.replace("if (this.hovered && this.hovered !== o) { this.hovered.material = this.mats.wood; }", "if (this.hovered && this.hovered !== o) { this.hovered.material = this.hovered.userData.baseMat || this.mats.carpet; }")
r = r.replace("if (o) { if (!this.hoverMat) this.hoverMat = std('#d9874a', { roughness: .7 }); o.material = this.hoverMat; }", "if (o) { if (!this.hoverMat) this.hoverMat = std('#f2b53a', { roughness: .7 }); o.material = this.hoverMat; }")
r = r.replace("const hit = this.pick(e).intersectObjects(lv.userData.floorGroup.children)[0];", "const hit = this.pick(e).intersectObjects(lv.userData.floorGroup.children.filter(m => m.userData.flat))[0];")
r = r.replace("window.CS3D = { Viewer, M, CX, CZ };", "window.OH3D = { Viewer, M, CX, CZ };")
open('/home/claude/oldham/src/rest.js', 'w').write(r)
print('ok', 'photo' in t)
