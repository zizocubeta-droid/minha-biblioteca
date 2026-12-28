// Encontra os quatro cantos de uma capa na imagem e endireita. Sem bibliotecas: gradiente, Hough e escolha do melhor quadrilátero.
// Cantos na ordem: superior esquerdo, superior direito, inferior direito, inferior esquerdo.
export function detectar(px, w, h) {
  const n = w * h, B = [new Float32Array(n), new Float32Array(n), new Float32Array(n)];
  for (let c = 0; c < 3; c++) { // desfoque 5x5 separável
    const t = new Float32Array(n), K = [1, 4, 6, 4, 1];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let k = -2; k <= 2; k++) s += K[k + 2] * px[(y * w + Math.min(w - 1, Math.max(0, x + k))) * 4 + c]; t[y * w + x] = s / 16; }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let k = -2; k <= 2; k++) s += K[k + 2] * t[Math.min(h - 1, Math.max(0, y + k)) * w + x]; B[c][y * w + x] = s / 16; }
  }
  const gx = new Float32Array(n), gy = new Float32Array(n), mg = new Float32Array(n), am = [];
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x; let m = 0;
    for (const b of B) {
      const a = b[i - w + 1] + 2 * b[i + 1] + b[i + w + 1] - b[i - w - 1] - 2 * b[i - 1] - b[i + w - 1], d = b[i + w - 1] + 2 * b[i + w] + b[i + w + 1] - b[i - w - 1] - 2 * b[i - w] - b[i - w + 1], q = Math.hypot(a, d);
      if (q > m) { m = q; gx[i] = a; gy[i] = d; }
    }
    mg[i] = m; if ((x + y) % 3 === 0) am.push(m);
  }
  am.sort((a, b) => a - b); const lim = Math.max(14, Math.min(60, am[Math.floor(am.length * .8)] * .8));
  const NT = 120, PR = 2, R = Math.ceil(Math.hypot(w, h) / PR), ac = new Float32Array(NT * (2 * R + 1)), cs = [], sn = [];
  for (let t = 0; t < NT; t++) { cs.push(Math.cos(t * Math.PI / NT)); sn.push(Math.sin(t * Math.PI / NT)); }
  const borda = new Uint8Array(n);
  for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) {
    const i = y * w + x, m = mg[i]; if (m < lim) continue;
    const dx = Math.round(gx[i] / m), dy = Math.round(gy[i] / m); if (mg[i + dy * w + dx] > m || mg[i - dy * w - dx] > m) continue;
    borda[i] = 1; const t0 = Math.round(Math.atan2(gy[i], gx[i]) / Math.PI * NT), p = Math.sqrt(Math.min(m, 160));
    for (let k = -4; k <= 4; k++) { const t = ((t0 + k) % NT + NT) % NT; ac[t * (2 * R + 1) + Math.round((x * cs[t] + y * sn[t]) / PR) + R] += p; }
  }
  // Linhas mais fortes: quase verticais (normal perto de 0°) e quase horizontais (normal perto de 90°).
  const picos = quer => {
    const l = []; for (let t = 0; t < NT; t++) { const g = t * 180 / NT, ok = quer === 'v' ? g < 28 || g > 152 : g > 62 && g < 118; if (ok) for (let r = 0; r <= 2 * R; r++) { const v = ac[t * (2 * R + 1) + r]; if (v > 60) l.push([v, t, r - R]); } }
    l.sort((a, b) => b[0] - a[0]); const s = [];
    for (const [v, t, r] of l) {
      const c = cs[t], z = sn[t], rho = r * PR, L = { c, z, rho, v }, pos = u => quer === 'v' ? (u.rho - h / 2 * u.z) / u.c : (u.rho - w / 2 * u.c) / u.z, inc = u => quer === 'v' ? u.z / u.c : u.c / u.z;
      L.p = pos(L); L.i = inc(L); if (s.some(o => Math.abs(o.p - L.p) < 5 && Math.abs(o.i - L.i) < .09)) continue;
      s.push(L); if (s.length >= 16) break;
    } return s;
  };
  const V = picos('v'), H = picos('h'), cruz = (a, b) => { const d = a.c * b.z - b.c * a.z; return [(a.rho * b.z - b.rho * a.z) / d, (b.rho * a.c - a.rho * b.c) / d]; };
  // Fração de um lado coberta por bordas alinhadas com ele.
  const apoio = (p, q) => {
    const X = q[0] - p[0], Y = q[1] - p[1], L = Math.hypot(X, Y), nx = -Y / L, ny = X / L, N = Math.max(16, Math.min(48, Math.round(L / 4))); let s = 0, den = 0;
    for (let k = 1; k < N; k++) {
      const x = p[0] + X * k / N, y = p[1] + Y * k / N; if (x < 2 || y < 2 || x > w - 3 || y > h - 3) { den++; continue; } den++;
      for (let o = -2; o <= 2; o++) { const i = Math.round(y + ny * o) * w + Math.round(x + nx * o); if (mg[i] >= lim * .7 && Math.abs(gx[i] * nx + gy[i] * ny) > .88 * mg[i]) { s++; break; } }
    } return den ? s / den : 0;
  };
  // Cor logo fora do lado: o fundo costuma ser parecido nos quatro lados, o miolo da capa não.
  const fora = (p, q) => { const X = q[0] - p[0], Y = q[1] - p[1], L = Math.hypot(X, Y), nx = Y / L, ny = -X / L, s = [0, 0, 0]; let m = 0; for (let k = 1; k < 12; k++) { const x = Math.round(p[0] + X * k / 12 + nx * 6), y = Math.round(p[1] + Y * k / 12 + ny * 6); if (x < 0 || y < 0 || x >= w || y >= h) continue; m++; for (let c = 0; c < 3; c++) s[c] += B[c][y * w + x]; } return m ? s.map(v => v / m) : null; };
  // Degrau de cor entre dentro e fora: separa a borda da capa de riscos do fundo (rejunte, veio da madeira).
  const degrau = (p, q) => {
    const X = q[0] - p[0], Y = q[1] - p[1], L = Math.hypot(X, Y), nx = Y / L, ny = -X / L; let s = 0, m = 0;
    for (let k = 1; k < 20; k++) {
      const x = p[0] + X * k / 20, y = p[1] + Y * k / 20, a = [Math.round(x + nx * 6), Math.round(y + ny * 6)], b = [Math.round(x - nx * 6), Math.round(y - ny * 6)];
      if ([a, b].some(v => v[0] < 0 || v[1] < 0 || v[0] >= w || v[1] >= h)) continue;
      const i = a[1] * w + a[0], j = b[1] * w + b[0]; s += Math.min(1, Math.hypot(B[0][i] - B[0][j], B[1][i] - B[1][j], B[2][i] - B[2][j]) / 45); m++;
    } return m > 4 ? s / m : .4;
  };
  let melhor = null, nota = 0; const memo = new Map(), cand = [];
  for (const a of V) for (const b of V) {
    if (b.p - a.p < w * .2) continue;
    for (const c of H) for (const d of H) {
      if (d.p - c.p < h * .2) continue;
      const Q = [cruz(a, c), cruz(b, c), cruz(b, d), cruz(a, d)]; if (Q.some(p => !(p[0] > -w * .02 && p[1] > -h * .02 && p[0] < w * 1.02 && p[1] < h * 1.02))) continue;
      const la = Q.map((p, i) => Math.hypot(Q[(i + 1) % 4][0] - p[0], Q[(i + 1) % 4][1] - p[1])), lg = (la[0] + la[2]) / 2, at = (la[1] + la[3]) / 2, pr = at / lg;
      if (pr < .95 || pr > 2.1 || Math.min(la[0], la[2]) / Math.max(la[0], la[2]) < .68 || Math.min(la[1], la[3]) / Math.max(la[1], la[3]) < .68) continue;
      const area = Math.abs(Q.reduce((s, p, i) => { const q = Q[(i + 1) % 4]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2 / n; if (area < .1) continue;
      cand.push([Q, area, pr, a.v + b.v + c.v + d.v]);
    }
  }
  cand.sort((a, b) => b[3] * (.5 + b[1]) - a[3] * (.5 + a[1]));
  for (const [Q, area, pr] of cand.slice(0, 700)) {
    const ap = Q.map((p, i) => { const q = Q[(i + 1) % 4], k = [p[0], p[1], q[0], q[1]].map(Math.round).join(); if (!memo.has(k)) memo.set(k, apoio(p, q)); return memo.get(k); });
    const mi = Math.min(...ap), me = (ap[0] + ap[1] + ap[2] + ap[3]) / 4; if (mi < .3 || me < .55) continue;
    const f = Q.map((p, i) => fora(p, Q[(i + 1) % 4])).filter(Boolean); let dv = 0; if (f.length > 1) { const md = [0, 1, 2].map(c => f.reduce((s, v) => s + v[c], 0) / f.length); dv = f.reduce((s, v) => s + Math.hypot(...v.map((u, c) => u - md[c])), 0) / f.length; }
    const dg = Q.map((p, i) => degrau(p, Q[(i + 1) % 4])), nt = me * 1.1 + mi * .7 + (dg[0] + dg[1] + dg[2] + dg[3]) * .14 + Math.min(...dg) * .55 + Math.sqrt(area) * .75 - Math.min(.45, dv / 170) - Math.abs(pr - 1.47) * .18; if (nt > nota) { nota = nt; melhor = Q; }
  }
  if (!melhor || nota <= 2.1) return null;
  // Refina cada lado: procura a borda mais forte perto dele e ajusta uma reta, descartando pontos fora do padrão.
  for (const al of [6, 3]) {
    const ls = melhor.map((p, i) => {
      const q = melhor[(i + 1) % 4], X = q[0] - p[0], Y = q[1] - p[1], L = Math.hypot(X, Y), nx = -Y / L, ny = X / L; let pts = [];
      for (let k = 2; k < 60; k++) {
        const t = k / 61, x = p[0] + X * t, y = p[1] + Y * t; let m = lim * .6, bo = null;
        for (let o = -al; o <= al; o += .5) { const xi = Math.round(x + nx * o), yi = Math.round(y + ny * o); if (xi < 1 || yi < 1 || xi > w - 2 || yi > h - 2) continue; const j = yi * w + xi, v = Math.abs(gx[j] * nx + gy[j] * ny); if (v > .85 * mg[j] && v * (1 - Math.abs(o) / al * .35) > m) { m = v * (1 - Math.abs(o) / al * .35); bo = o; } }
        if (bo !== null) pts.push([t * L, bo]);
      }
      let A = 0, C = 0;
      for (let r = 0; r < 4 && pts.length > 11; r++) {
        const N = pts.length, mx = pts.reduce((z, u) => z + u[0], 0) / N, my = pts.reduce((z, u) => z + u[1], 0) / N; let sxy = 0, sxx = 0; for (const [u, v] of pts) { sxy += (u - mx) * (v - my); sxx += (u - mx) ** 2; }
        A = sxy / sxx; C = my - A * mx; const er = pts.map(u => Math.abs(u[1] - A * u[0] - C)), md = [...er].sort((c, d) => c - d)[N >> 1]; const f = pts.filter((_, j) => er[j] <= Math.max(.8, md * 2.2)); if (f.length === N) break; pts = f;
      }
      if (pts.length <= 11) { A = 0; C = 0; }
      return [[p[0] + nx * C, p[1] + ny * C], [q[0] + nx * (A * L + C), q[1] + ny * (A * L + C)]];
    });
    const it = ([a, b], [c, d]) => { const r = [b[0] - a[0], b[1] - a[1]], s = [d[0] - c[0], d[1] - c[1]], z = r[0] * s[1] - r[1] * s[0], t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / z; return [a[0] + r[0] * t, a[1] + r[1] * t]; };
    melhor = melhor.map((_, i) => it(ls[(i + 3) % 4], ls[i]));
  }
  return melhor.every(p => p.every(Number.isFinite)) ? { cantos: melhor.map(([x, y]) => [Math.min(1, Math.max(0, x / w)), Math.min(1, Math.max(0, y / h))]), nota } : null;
}
// Matriz que leva o retângulo [0,1]² aos quatro cantos.
function projecao(q) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q, sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3, dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2, d = dx1 * dy2 - dx2 * dy1, g = (sx * dy2 - dx2 * sy) / d, k = (dx1 * sy - sx * dy1) / d;
  return [x1 - x0 + g * x1, x3 - x0 + k * x3, x0, y1 - y0 + g * y1, y3 - y0 + k * y3, y0, g, k];
}
// Recorta, endireita e ajusta a luz. "f" é {data,width,height}; devolve o mesmo formato.
export function endireitar(f, cantos, alto = 640) {
  const W = f.width, H = f.height, P = cantos.map(([x, y]) => [x * W, y * H]), l = (a, b) => Math.hypot(P[a][0] - P[b][0], P[a][1] - P[b][1]);
  const lg = (l(0, 1) + l(3, 2)) / 2, at = (l(0, 3) + l(1, 2)) / 2, oh = Math.round(Math.min(alto, Math.max(200, at))), ow = Math.max(80, Math.round(oh * Math.min(1.1, Math.max(.45, lg / at))));
  // Entra um pouco (0,6%) para não sobrar fio do fundo na borda.
  const m = projecao(P), o = new Uint8ClampedArray(ow * oh * 4), D = f.data, e = .006;
  const passos = Math.max(1, Math.min(3, Math.round(at / oh)));
  for (let y = 0; y < oh; y++) for (let x = 0; x < ow; x++) {
    let r = 0, g = 0, b = 0;
    for (let j = 0; j < passos; j++) for (let i = 0; i < passos; i++) {
      const u = e + (1 - 2 * e) * (x + (i + .5) / passos) / ow, v = e + (1 - 2 * e) * (y + (j + .5) / passos) / oh, z = m[6] * u + m[7] * v + 1;
      const X = Math.min(W - 1.001, Math.max(0, (m[0] * u + m[1] * v + m[2]) / z - .5)), Y = Math.min(H - 1.001, Math.max(0, (m[3] * u + m[4] * v + m[5]) / z - .5)), xi = X | 0, yi = Y | 0, a = X - xi, c = Y - yi, k = (yi * W + xi) * 4, q = k + W * 4;
      const p0 = (1 - a) * (1 - c), p1 = a * (1 - c), p2 = (1 - a) * c, p3 = a * c;
      r += D[k] * p0 + D[k + 4] * p1 + D[q] * p2 + D[q + 4] * p3; g += D[k + 1] * p0 + D[k + 5] * p1 + D[q + 1] * p2 + D[q + 5] * p3; b += D[k + 2] * p0 + D[k + 6] * p1 + D[q + 2] * p2 + D[q + 6] * p3;
    }
    const t = passos * passos, k = (y * ow + x) * 4; o[k] = r / t; o[k + 1] = g / t; o[k + 2] = b / t; o[k + 3] = 255;
  }
  // Luz: estica claros e escuros com limite, igual nos três canais, para não mudar as cores da capa.
  const hi = new Uint32Array(256); for (let k = 0; k < o.length; k += 4) hi[(o[k] * 54 + o[k + 1] * 183 + o[k + 2] * 19) >> 8]++;
  const tot = ow * oh, pc = q => { let s = 0; for (let i = 0; i < 256; i++) { s += hi[i]; if (s >= tot * q) return i; } return 255; }, bx = Math.min(40, pc(.01) * .8), al = pc(.99), gn = Math.min(1.7, 246 / Math.max(60, al - bx + 1));
  if (gn > 1.02 || bx > 4) for (let k = 0; k < o.length; k++) if (k % 4 !== 3) o[k] = (o[k] - bx) * gn;
  return { data: o, width: ow, height: oh };
}
