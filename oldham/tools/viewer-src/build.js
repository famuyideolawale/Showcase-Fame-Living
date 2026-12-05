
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
