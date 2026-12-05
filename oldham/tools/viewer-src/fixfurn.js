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
