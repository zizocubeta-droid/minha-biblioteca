// Tela principal: palco com o livro em 3D, estante deslizante, leitura (sinopse e resenha) e parede de áreas.
import { A, ver, cor, nome, capa, esc, chave, hs, semImagemQuebrada, capaOk } from './visual.js';
import { pedirCapa } from './camera.js';
import { numeroVolume } from './isbn.js';
const calmo = matchMedia('(prefers-reduced-motion:reduce)').matches, esp = ms => new Promise(r => setTimeout(r, ms));
const IC = { busca: '<path d="M10 3a7 7 0 1 0 4.2 12.600l5.100 5.100 1.800-1.800-5.100-5.100A7 7 0 0 0 10 3zm0 2.500a4.500 4.500 0 1 1 0 9 4.500 4.500 0 0 1 0-9z"/>', capas: '<path d="M3 3h5v8H3zM10 3h5v8h-5zM17 3h4v8h-4zM3 13h5v8H3zM10 13h5v8h-5zM17 13h4v8h-4z"/>', aj: '<path d="M3 6h10V3.500h3V6h5v2.500h-5V11h-3V8.500H3zM3 15.500h4V13h3v2.500h11V18H10v2.500H7V18H3z"/>' };
const ico = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg>`;
export const MARCA = '<svg viewBox="0 0 34 26" preserveAspectRatio="none" aria-hidden="true"><path d="M0 4h5v22H0zM7 0h2v26H7zM11 7h7v19h-7zM20 2h3v24h-3zM25 9h2v17h-2zM29 0h5v26h-5z"/></svg><span>Iolega<br>Livros</span>';
export function pintar(area) { const a = A[area] || A.j, r = document.documentElement.style; r.setProperty('--fundo', a.f); r.setProperty('--tinta', a.t); document.querySelector('meta[name=theme-color]').content = a.f; }

// Ordena por área e título e abre um vão para cada volume que falta em uma coleção.
export function arrumar(livros) {
  const cmp = new Intl.Collator('pt-BR', { numeric: true, sensitivity: 'base' }).compare, fim = [];
  for (const k of Object.keys(A)) {
    const bs = livros.map(ver).filter(b => b.a === k).sort((x, y) => cmp(x.c || x.t, y.c || y.t) || cmp(x.c, y.c) || (numeroVolume(x.v) || 0) - (numeroVolume(y.v) || 0) || cmp(x.t, y.t));
    const vistas = new Set();
    for (const b of bs) {
      if (!b.c) { fim.push(b); continue; }
      if (vistas.has(b.c)) continue; vistas.add(b.c);
      const g = bs.filter(x => x.c === b.c), tem = new Set(g.map(x => numeroVolume(x.v)).filter(Boolean)), tot = Math.min(60, Math.max(0, ...tem, ...g.map(x => +x.l.totalVolumes || 0)));
      fim.push(...g.filter(x => !numeroVolume(x.v)));
      for (let i = 1; i <= tot; i++) tem.has(i) ? fim.push(...g.filter(x => numeroVolume(x.v) === i)) : fim.push({ id: `vao:${b.c}:${i}`, a: k, t: '', u: '', d: '', p: 280, c: b.c, v: i, vao: true });
    }
  }
  return fim;
}
let ultimo = null, abriu = false;
export const focar = id => { ultimo = id; };

export function casa(tela, x) {
  const ac = new AbortController(), on = (e, t, f, o = {}) => e.addEventListener(t, f, { signal: ac.signal, ...o });
  document.body.className = 'casa';
  tela.innerHTML = `<div id="app"><header class="cab"><div class="marca">${MARCA}</div><button id="ab" aria-label="Buscar livro">${ico('busca')}<span>Buscar</span></button><a href="#/capas" aria-label="Ver capas e lista">${ico('capas')}<span>Capas</span></a><a href="#/ajustes" aria-label="Ajustes">${ico('aj')}<span>Ajustes</span></a><a id="ler" href="#/ler">Ler código</a></header>
  <div id="busca" hidden><input id="q" type="text" autocomplete="off" placeholder="Título, autor ou assunto" aria-label="Título, autor ou assunto"><button id="fb">Fechar</button></div>
  <section id="palco"><div id="txt" aria-live="polite"><h1 id="tit"></h1><p id="aut"></p><p id="ed"></p></div>
  <div id="cena"><div class="sup"><div id="livro" role="button" tabindex="0" aria-label="Abrir o livro"><div id="tras" class="f"></div><div id="corte" class="f"></div><div id="topo" class="f"></div><div id="base" class="f"></div><div id="folha" class="f"></div><div id="lomb" class="f"></div><div id="capa"><div class="f" id="arte"></div><div class="f v"></div></div></div><div id="som"></div></div></div></section>
  <div id="leg"><p id="nota"></p><p id="dica"></p></div><div id="est" role="group" aria-label="Estante"></div><nav id="areas" aria-label="Áreas"></nav><section id="leitura" hidden aria-label="Sobre o livro"></section></div>
  <div id="scan" hidden><div class="cx"><div id="cod"></div></div></div>`;
  const $ = i => document.getElementById(i), est = $('est'), L = $('livro'), P = $('palco');
  semImagemQuebrada($('arte'));
  let B = [], sel = -1, els = [], xs = [], filtro = '', pend = 0, vivo = true;

  const VAZIO = { id: 'vazio', a: 'j', t: '', u: '', d: '', p: 280, c: '', v: '', vao: true, nada: true };
  function montar(alvo) {
    const real = x.livros(), rev = real.filter(l => l.status !== 'ok').length; B = arrumar(real); if (!B.length) B = [VAZIO];
    est.innerHTML = B.map((b, i) => { const c = cor(b), h = hs(b.c || b.t); return b.nada ? '' : `<button class="s f${h % 3} ${b.vao ? 'vz' : ''}" data-i="${i}" aria-label="${b.vao ? `Falta o volume ${b.v} de ${esc(b.c)}` : esc(nome(b))}" style="--w:${Math.round(25 + Math.min(b.p, 1200) / 52)}px;--h:${66 + h % 15}%;--c:${c[0]};--ct:${c[2]};--k:${c[3]}"><span>${b.vao ? 'Falta o ' + b.v : esc(nome(b))}</span><i></i></button>`; }).join('');
    els = [...est.children];
    $('areas').innerHTML = Object.entries(A).map(([k, a]) => `<button data-a="${k}" style="background:${a.c[0][0]};color:${a.c[0][2]}"><span>${a.n}</span><b>${B.filter(b => b.a === k && !b.vao).length}</b></button>`).join('');
    $('nota').innerHTML = rev ? `<a href="#/conferir">Conferir ${rev} ${rev === 1 ? 'livro' : 'livros'}</a>` : real.length ? (real.length === 1 ? '1 livro' : real.length + ' livros') : '';
    filtrar(); sel = -1;
    if (B[0].nada) return escolher(0);
    let i = B.findIndex(b => b.id === alvo); if (i < 0) i = Math.min(B.length - 1, Math.floor(est.clientWidth / 70));
    while (i > 0 && B[i].vao && B[i].id !== alvo) i--;
    ir(i); onda();
  }
  function filtrar() { const p = chave(filtro).split(/\s+/).filter(Boolean); els.forEach((e, i) => { const b = B[i], t = b.vao ? '' : chave([b.t, b.u, b.c, b.l.assunto, b.l.isbn, b.l.editora, b.l.resenha].join(' ')); e.hidden = p.length > 0 && (b.vao || !p.every(w => t.includes(w))); }); medir(); }
  function medir() { xs = els.map(e => e.hidden ? -1e6 : e.offsetLeft + e.offsetWidth / 2); }
  function onda() {
    pend = 0; if (!vivo || !els.length || est.hidden) return; if (est.scrollTop) est.scrollTop = 0;
    const m = est.scrollLeft + est.clientWidth / 2; let d0 = 1e9, k = -1;
    els.forEach((e, i) => { const d = xs[i] - m, q = Math.abs(d); if (q < d0) { d0 = q; k = i; } if (q < est.clientWidth) { const f = calmo ? +(q < 16) : Math.exp(-(d * d) / 5200); e.style.transform = `translateY(${(1 - f) * 22}px) scale(${1 + f * .13})`; } });
    if (k >= 0 && d0 < 1e5 && k !== sel) escolher(k);
  }
  const pedir = () => { if (!pend) pend = requestAnimationFrame(onda); };
  const ir = (i, s) => { if (els[i]) est.scrollTo({ left: xs[i] - est.clientWidth / 2, behavior: s && !calmo ? 'smooth' : 'auto' }); pedir(); };
  on(est, 'scroll', pedir, { passive: true });
  on(est, 'wheel', e => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { est.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
  let ar = null, moveu = 0;
  on(est, 'pointerdown', e => { if (e.pointerType === 'mouse') ar = { x: e.clientX, s: est.scrollLeft }; moveu = 0; });
  on(window, 'pointermove', e => { if (ar) { moveu = Math.max(moveu, Math.abs(e.clientX - ar.x)); est.scrollLeft = ar.s - (e.clientX - ar.x); } });
  on(window, 'pointerup', () => { ar = null; });
  on(est, 'click', e => { const b = e.target.closest('.s'); if (b && moveu < 6) { const i = +b.dataset.i; i === sel ? alternar() : ir(i, 1); } });
  on($('areas'), 'click', e => { const b = e.target.closest('button'); if (!b) return; limpar(); const i = B.findIndex(y => y.a === b.dataset.a && !y.vao); i < 0 ? x.avisar('Nenhum livro nesta área ainda.') : ir(i, 1); });

  /* livro em 3D */
  let ry = 32, rx = 6, vy = 0, vx = 0, tx = 0, pg = null, aberto = false, rodando = 0;
  function quadro() {
    rodando = 0; if (!vivo) return; const T = aberto ? -14 : 32, X = aberto ? .5 : 0;
    if (!pg) { vy += (T - ry) * .035; vy *= .86; ry += vy; vx += (6 - rx) * .05; vx *= .8; rx += vx; }
    tx += (X - tx) * .12; L.style.transform = `translateX(${tx * 100}%) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
    if (pg || Math.abs(vy) > .01 || Math.abs(T - ry) > .03 || Math.abs(vx) > .01 || Math.abs(X - tx) > .002) girar();
  }
  const girar = () => { if (!rodando) rodando = requestAnimationFrame(quadro); };
  function mostrar(v) {
    if (v === aberto) return; aberto = v; L.classList.toggle('aberto', v); $('app').classList.toggle('lendo', v);
    L.setAttribute('aria-label', v ? 'Fechar o livro' : 'Abrir o livro');
    for (const i of ['leg', 'est', 'areas']) $(i).hidden = v; $('leitura').hidden = !v; $('busca').hidden = v || !filtro;
    if (v) leitura(); else { medir(); const i = sel; ir(i); L.focus({ preventScroll: true }); }
    if (calmo) { ry = v ? -14 : 32; tx = v ? .5 : 0; } girar();
  }
  // Abrir entra no histórico: o botão Voltar do celular fecha o livro em vez de sair do aplicativo.
  const alternar = () => { if (aberto) history.back(); else if (B[sel] && !B[sel].vao) { history.pushState({ livro: 1 }, ''); mostrar(true); } };
  on(window, 'popstate', () => { if (aberto && !history.state?.livro) mostrar(false); });
  on(P, 'pointerdown', e => { pg = { x: e.clientX, y: e.clientY, ry, rx, m: 0, lx: e.clientX }; P.setPointerCapture(e.pointerId); });
  on(P, 'pointermove', e => { if (!pg) return; const dx = e.clientX - pg.x, dy = e.clientY - pg.y; pg.m = Math.max(pg.m, Math.hypot(dx, dy)); vy = (e.clientX - pg.lx) * .4; pg.lx = e.clientX; ry = pg.ry + dx * .55; rx = Math.max(-28, Math.min(34, pg.rx - dy * .3)); girar(); });
  const solta = e => { if (!pg) return; const m = pg.m; pg = null; ry = ((ry + 180) % 360 + 360) % 360 - 180; if (m < 6 && e.type === 'pointerup') { const r = L.getBoundingClientRect(); if (e.clientX > r.left - 30 && e.clientX < r.right + 30 && e.clientY > r.top - 20 && e.clientY < r.bottom + 20) alternar(); } girar(); };
  on(P, 'pointerup', solta); on(P, 'pointercancel', solta);
  on(L, 'keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); alternar(); } });
  function escolher(i, quieto) {
    const b = B[i], dir = Math.sign(i - sel) || 1, a = A[b.a], c = cor(b); sel = i; if (!b.vao) ultimo = b.id;
    pintar(b.a);
    for (const [k, v] of Object.entries({ '--c': c[0], '--c2': c[1], '--ct': c[2], '--k': c[3], '--gr': (.1 + Math.min(b.p, 1200) / 1200 * .16).toFixed(3) })) L.style.setProperty(k, v);
    L.classList.toggle('vaz', !!b.vao);
    const t = b.nada ? 'Sua estante começa aqui' : b.vao ? 'Falta o volume ' + b.v : b.t, H = $('tit'); H.textContent = t + (!b.vao && b.v ? ' ' + b.v : '');
    const mw = Math.max(...t.split(' ').map(p => p.length)); H.className = t.length > 52 ? 'ggg' : t.length > 26 || mw > 12 ? 'gg' : t.length > 13 || mw > 9 ? 'g' : '';
    $('aut').textContent = b.nada ? 'Leia o código de barras do primeiro livro' : b.vao ? 'Coleção ' + b.c : b.u || 'Autor a preencher';
    $('ed').textContent = b.nada ? '' : b.vao ? 'O vão na estante mostra o que falta' : b.d || a.n;
    $('dica').textContent = b.vao ? '' : 'Arraste para girar, toque para abrir';
    $('arte').innerHTML = b.vao ? '' : capa(b) + '<div class="brilho"></div>'; $('lomb').innerHTML = `<span>${esc(nome(b))}</span><i></i>`;
    $('folha').innerHTML = b.vao ? '' : `<b>${esc(nome(b))}</b><p>${esc(b.u)}</p><p>${esc([b.d, b.l.editora].filter(Boolean).join(', '))}</p>`;
    [...$('areas').children].forEach(y => y.setAttribute('aria-pressed', y.dataset.a === b.a));
    if (!calmo && !quieto) { ry = 32 + dir * 70; vy = -dir * 2; } girar();
  }

  /* sinopse e resenha */
  function leitura() {
    const b = B[sel], l = b.l, D = $('leitura'), ex = Object.entries(l.extras || {}).filter(([, v]) => v);
    const fi = [['Autor', l.autor], ['Editora', l.editora], ['Edição', b.d], ['Páginas', l.paginas], ['Área', A[b.a].n], ['Coleção', l.colecao], ['ISBN', l.isbn], ...ex, ['Anotações', l.notas]].filter(([, v]) => v);
    D.innerHTML = `<div class="fw"><button id="fl" aria-label="Fechar o livro">Fechar</button></div><div class="cols">
    ${l.sinopse ? `<article><h2>Sinopse</h2><p id="sin">${esc(l.sinopse)}</p><button id="mais" class="lk" hidden>Ler mais</button><small>Texto de divulgação. Fonte: ${esc(l.sinopseFonte || 'base de dados')}.</small></article>` : ''}
    <form id="fr"><h2>Minha resenha</h2><div class="est5" role="radiogroup" aria-label="Minha nota">${[1, 2, 3, 4, 5].map(n => `<button type="button" role="radio" data-n="${n}" aria-label="${n} de 5"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.800l3.100 6.600 7.200.9-5.300 5 1.400 7.200L12 18l-6.400 3.500L7 14.300l-5.300-5 7.200-.9z"/></svg></button>`).join('')}</div>
    <textarea id="res" rows="4" maxlength="3000" aria-label="Minha resenha" placeholder="O que ficou deste livro para você?">${esc(l.resenha)}</textarea><div class="rl"><label>Lido em <input id="lido" type="date" value="${esc(l.lidoEm)}"></label><span id="sv" aria-live="polite"></span></div></form>
    <div class="fch"><h2>Ficha</h2><dl>${fi.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl><div class="acoes"><a class="bt" href="#/livro/${esc(l.id)}">Editar ficha</a><button type="button" class="bt" id="fcap">${capaOk(l.capa) ? 'Trocar capa' : 'Fotografar capa'}</button><button type="button" class="bt perigo" id="exc">Excluir livro</button></div><div id="cexc" class="cexc" role="group" aria-label="Confirmar exclusão" hidden><p>Excluir este livro da estante, em todos os aparelhos?</p><button type="button" class="bt exs" id="exs">Sim, excluir</button><button type="button" class="bt" id="exn">Cancelar</button></div></div></div>`;
    D.scrollTop = 0; $('fl').onclick = alternar;
    $('exc').onclick = () => { $('cexc').hidden = false; $('cexc').scrollIntoView({ block: 'nearest', behavior: calmo ? 'auto' : 'smooth' }); $('exn').focus({ preventScroll: true }); };
    $('exn').onclick = () => { $('cexc').hidden = true; $('exc').focus(); };
    $('exs').onclick = async () => {
      const at = x.livros().find(y => y.id === l.id) || l, viz = [B[sel + 1], B[sel - 1]].find(y => y && !y.vao);
      $('exs').disabled = true;
      await new Promise(r => { addEventListener('popstate', r, { once: true }); history.back(); });
      ultimo = viz ? viz.id : null;
      try { await x.excluir(at); } catch (z) { x.falhou(z); }
    };
    $('fcap').onclick = async () => {
      const c = await pedirCapa(x.avisar); if (!c) return;
      try { const n = { ...x.livros().find(y => y.id === l.id), capa: c }; b.l = n; await x.gravar(n); if (!vivo || B[sel]?.id !== b.id) return; $('arte').innerHTML = capa(b) + '<div class="brilho"></div>'; if ($('fcap')) $('fcap').textContent = 'Trocar capa'; x.avisar('Capa salva'); } catch (z) { x.falhou(z); }
    };
    const s = $('sin'); if (s && s.scrollHeight > s.clientHeight + 4) { $('mais').hidden = false; $('mais').onclick = () => { const v = s.classList.toggle('tudo'); $('mais').textContent = v ? 'Mostrar menos' : 'Ler mais'; }; }
    let nota = +l.nota || 0, tm; const est5 = () => D.querySelectorAll('.est5 button').forEach(e => { e.classList.toggle('on', +e.dataset.n <= nota); e.setAttribute('aria-checked', +e.dataset.n === nota); }); est5();
    const id = l.id, guardar = async () => { clearTimeout(tm); tm = 0; const at = x.livros().find(y => y.id === id), r = $('res'); if (!at || !r) return; const n = { ...at, resenha: r.value.trim(), nota, lidoEm: $('lido').value }; b.l = n; try { await x.gravar(n); if ($('sv')) $('sv').textContent = 'Salvo'; } catch (e) { x.falhou(e); } };
    D.querySelector('.est5').onclick = e => { const k = e.target.closest('button'); if (k) { nota = nota === +k.dataset.n ? 0 : +k.dataset.n; est5(); guardar(); } };
    $('res').oninput = () => { $('sv').textContent = ''; clearTimeout(tm); tm = setTimeout(guardar, 700); }; $('res').onblur = () => tm && guardar(); $('lido').onchange = guardar; $('fr').onsubmit = e => e.preventDefault();
  }

  /* busca */
  function limpar() { if ($('busca').hidden && !filtro) return; filtro = ''; $('q').value = ''; $('busca').hidden = true; filtrar(); }
  $('ab').onclick = () => { if (aberto) alternar(); $('busca').hidden = false; $('q').focus(); };
  $('fb').onclick = () => { const id = ultimo; limpar(); ir(Math.max(0, B.findIndex(b => b.id === id))); $('ab').focus(); };
  $('q').oninput = e => { filtro = e.target.value.trim(); filtrar(); const v = els.findIndex(y => !y.hidden); if (v < 0) { $('tit').className = 'g'; $('tit').textContent = 'Nada com esse nome'; $('aut').textContent = 'Tente outro título, autor ou assunto'; $('ed').textContent = ''; sel = -1; } else ir(v); };
  on(window, 'keydown', e => {
    if (/INPUT|TEXTAREA/.test(e.target.tagName) && e.key !== 'Escape') return;
    if (e.key === 'Escape') { if (aberto) alternar(); else if (!$('busca').hidden) $('fb').click(); }
    if (!aberto && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { const d = e.key === 'ArrowRight' ? 1 : -1; let i = sel + d; while (els[i]?.hidden) i += d; if (els[i]) { e.preventDefault(); ir(i, 1); } }
  });
  on(window, 'resize', () => { if (!aberto) { medir(); ir(Math.max(sel, 0)); } });

  /* abertura: o código de barras vira a estante (uma vez por visita) */
  async function abertura() {
    abriu = true; if (calmo || B[0].nada) return;
    const c = $('cod'); for (let i = 0; i < 46; i++) { const u = document.createElement('u'); u.style.flex = [1, 2, 1, 3, 1, 1, 2, 1][i * 7 % 8]; if (i % 2) u.style.background = 'none'; c.append(u); }
    $('scan').hidden = false; await esp(550); if (!vivo) return;
    const us = [...c.children].filter(u => u.style.background !== 'none'), vis = els.filter(e => { const r = e.getBoundingClientRect(); return r.right > 0 && r.left < innerWidth; }).slice(0, us.length);
    est.style.visibility = $('leg').style.visibility = 'hidden'; $('scan').style.background = 'none'; c.style.visibility = 'hidden';
    const vs = us.slice(0, vis.length).map((u, i) => { const a = u.getBoundingClientRect(), r = vis[i].getBoundingClientRect(), v = document.createElement('div'); v.className = 'vo'; v.style.cssText = `width:${r.width}px;height:${r.height}px`; document.body.append(v); return [v, v.animate([{ transform: `translate(${a.left}px,${a.top}px) scale(${a.width / r.width},${a.height / r.height})`, background: '#132930' }, { transform: `translate(${r.left}px,${r.top}px)`, background: vis[i].style.getPropertyValue('--c') }], { duration: 720, delay: i * 14, easing: 'cubic-bezier(.6,0,.15,1)', fill: 'both' }).finished]; });
    await Promise.all(vs.map(v => v[1])); vs.forEach(v => v[0].remove()); if (!vivo) return;
    est.style.visibility = $('leg').style.visibility = ''; $('scan').hidden = true;
  }
  montar(ultimo); document.fonts.ready.then(() => { if (vivo && !aberto) { medir(); ir(Math.max(sel, 0)); } }); if (!abriu) abertura();
  const marca = ls => ls.map(l => [l.id, l.titulo, l.autor, l.area, l.colecao, l.volume, l.totalVolumes, l.status, l.capa?.length, l.paginas].join('|')).sort().join('\n'); let m0 = marca(x.livros());
  return {
    // Só redesenha a estante se algo visível nela mudou, e nunca com um livro aberto.
    atualizar() { const m = marca(x.livros()); if (m === m0) { B.forEach(b => { if (b.l) b.l = x.livros().find(l => l.id === b.id) || b.l; }); return; } if (aberto) return; m0 = m; montar(ultimo); },
    fechar() { vivo = false; ac.abort(); document.body.className = ''; document.querySelectorAll('.vo').forEach(v => v.remove()); }
  };
}
