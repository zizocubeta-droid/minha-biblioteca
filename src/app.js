import { normalizar, numeroVolume } from './isbn.js';
import { buscar } from './busca.js';
import { local, livrosDoAparelho, limparAparelho } from './dados.js';
import { lerQuadro, lerFoto } from './leitor.js';

const $ = (s, r = document) => r.querySelector(s), tela = $('#tela'), menu = $('#menu');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const chave = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const capaOk = u => /^(https:\/\/|data:image\/)/.test(u || '');
const cfg = window.BIBLIOTECA_CONFIG || {};
let livros = [], ajustes = {}, base, N, usuario, limparTela = () => {};
const est = { q: '', filtro: 'todos', ordem: 'titulo', sessao: [], pendLocal: 0 };

const CAMPOS = [
  ['titulo', 'Título', 'text', 'l'], ['subtitulo', 'Subtítulo', 'text', 'l'], ['autor', 'Autor', 'text', 'l'],
  ['editora', 'Editora', 'text', 'l'], ['edicao', 'Edição (número)', 'text'], ['ano', 'Ano', 'text'],
  ['paginas', 'Páginas', 'text'], ['idioma', 'Idioma', 'text'], ['assunto', 'Assunto ou área', 'text', 'l'],
  ['colecao', 'Coleção', 'text', 'l'], ['volume', 'Volume', 'text'], ['totalVolumes', 'Total de volumes', 'text'],
  ['isbn', 'ISBN', 'text', 'l'], ['notas', 'Anotações', 'area', 'l']
];
const PANOS = ['#7d1722', '#1f3f66', '#22563f', '#4b2f66', '#9a4a12', '#26292e', '#6d5a16', '#8b2a5b', '#1c6270', '#5a3a2a'];
const hash = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
const pano = l => PANOS[hash(l.colecao || l.titulo || l.isbn || l.id) % PANOS.length];
const nome = l => l.titulo || (l.isbn ? 'ISBN ' + l.isbn : 'Sem título');
const edicao = l => [l.edicao && (/^\d+$/.test(l.edicao) ? l.edicao + 'ª edição' : l.edicao), l.ano].filter(Boolean).join(', ');
const comVol = l => nome(l) + (l.volume ? ', vol. ' + l.volume : '');

let tAviso;
function avisar(t, ms = 3500) { const a = $('#aviso'); a.textContent = t; a.className = 'on'; clearTimeout(tAviso); tAviso = setTimeout(() => a.className = '', ms); }
const falhou = e => { console.error(e); avisar(e?.code === 'permission-denied' ? 'A nuvem recusou o acesso. Confira se o e-mail nas regras do Firestore é o desta conta.' : 'Não foi possível concluir: ' + (e?.message || e), 7000); };

function novo(d = {}) { const t = Date.now(); return { id: crypto.randomUUID(), status: 'conferir', extras: {}, fontes: [], criado: t, alterado: t, ...d }; }
const gravar = (...l) => base.salvar(...l.map(x => ({ ...x, alterado: Date.now() })));
const buscando = new Set();
async function completar(id) {
  let l = livros.find(x => x.id === id); if (!l?.isbn || buscando.has(id)) return;
  buscando.add(id); atualizarSessao();
  try {
    const r = await buscar(l.isbn);
    l = livros.find(x => x.id === id); if (!l) return;
    const m = { ...l };
    for (const c in r.dados) if (!m[c]) m[c] = r.dados[c];
    m.fontes = r.fontes;
    // Só diz "não encontrado" quando todas as bases responderam.
    m.status = r.achou ? 'conferir' : r.pendente ? 'pendente' : 'naoencontrado';
    await gravar(m);
  } catch (e) { falhou(e); } finally { buscando.delete(id); atualizarSessao(); }
}
async function completarPendentes() {
  const f = livros.filter(l => l.status === 'pendente' && l.isbn).map(l => l.id);
  for (let i = 0; i < f.length; i += 3) await Promise.all(f.slice(i, i + 3).map(completar));
}
const STATUS = { conferir: 'Conferir', pendente: 'Buscar dados', naoencontrado: 'Preencher' };

/* ---------- Acervo ---------- */
function filtrados() {
  const p = chave(est.q).split(/\s+/).filter(Boolean);
  const f = livros.filter(l => (est.filtro === 'todos' || l.status !== 'ok') &&
    (!p.length || (t => p.every(x => t.includes(x)))(chave([l.titulo, l.subtitulo, l.autor, l.editora, l.assunto, l.colecao, l.isbn, l.ano, l.notas, ...Object.values(l.extras || {})].join(' ')))));
  const c = new Intl.Collator('pt-BR', { numeric: true, sensitivity: 'base' });
  const o = { titulo: (a, b) => c.compare(nome(a), nome(b)) || (numeroVolume(a.volume) || 0) - (numeroVolume(b.volume) || 0), autor: (a, b) => c.compare(a.autor || '\uffff', b.autor || '\uffff'), ano: (a, b) => (+b.ano || 0) - (+a.ano || 0), recente: (a, b) => b.criado - a.criado };
  return f.sort(o[est.ordem]);
}
const lombada = l => `<a class="lomb" href="#/livro/${esc(l.id)}" tabindex="-1" style="--c:${pano(l)};--a:${88 + hash(l.colecao || l.id) % 30}px;--l:${Math.min(40, 20 + (+l.paginas || 200) / 60)}px"><span>${esc(comVol(l))}</span></a>`;
function acervo() {
  tela.innerHTML = `<header class="topo"><h1>Minha biblioteca</h1><p id="total"></p></header>
  <div id="prat" class="prat" aria-hidden="true"></div>
  <div class="barra"><input id="q" type="search" placeholder="Título, autor, assunto, ISBN" aria-label="Buscar no acervo" value="${esc(est.q)}">
  <div class="linha"><select id="filtro" aria-label="Mostrar"><option value="todos">Todos os livros</option><option value="rever">A conferir</option></select>
  <select id="ordem" aria-label="Ordenar"><option value="titulo">Por título</option><option value="autor">Por autor</option><option value="ano">Por ano</option><option value="recente">Mais recentes</option></select></div></div>
  <div id="rever"></div><ul id="lista" class="lista"></ul>`;
  $('#filtro').value = est.filtro; $('#ordem').value = est.ordem;
  $('#q').oninput = e => { est.q = e.target.value; lista(); };
  $('#filtro').onchange = e => { est.filtro = e.target.value; lista(); };
  $('#ordem').onchange = e => { est.ordem = e.target.value; lista(); };
  lista();
}
function lista() {
  if (!$('#lista')) return;
  const f = filtrados(), rev = livros.filter(l => l.status !== 'ok').length, pend = livros.filter(l => l.status === 'pendente').length;
  $('#total').textContent = livros.length === 1 ? '1 livro' : `${livros.length} livros`;
  $('#prat').innerHTML = f.map(lombada).join(''); $('#prat').hidden = !f.length;
  $('#rever').innerHTML = (rev ? `<a class="faixa" href="#/conferir">${rev === 1 ? 'Conferir 1 livro' : `Conferir ${rev} livros`}</a>` : '') + (pend ? `<button class="faixa claro" id="bp">Buscar dados de ${pend} ${pend === 1 ? 'livro' : 'livros'} sem consulta</button>` : '');
  if ($('#bp')) $('#bp').onclick = () => { avisar('Buscando dados'); completarPendentes(); };
  $('#lista').innerHTML = f.map(l => `<li><a href="#/livro/${esc(l.id)}">${capaOk(l.capa) ? `<img src="${esc(l.capa)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<i style="--c:${pano(l)}"></i>`}
   <span class="tx"><b>${esc(comVol(l))}</b><span>${esc(l.autor || 'Autor não informado')}</span><small>${esc([edicao(l), l.editora].filter(Boolean).join(', '))}</small></span>${STATUS[l.status] ? `<em>${STATUS[l.status]}</em>` : ''}</a></li>`).join('') ||
    `<li class="vazio">${livros.length ? 'Nenhum livro corresponde à busca.' : 'O acervo está vazio. <a href="#/ler">Leia o código de barras do primeiro livro</a> ou <a href="#/novo">cadastre à mão</a>.'}</li>`;
}

/* ---------- Ler ---------- */
function registrar(cod) {
  const isbn = normalizar(cod);
  if (!isbn) { avisar(/^977/.test(cod) ? 'Este é um código de revista (ISSN), não de livro. Cadastre à mão.' : 'Este código não é um ISBN. Procure o que começa com 978 ou 979, ou cadastre à mão.', 5000); return false; }
  const ja = livros.find(l => l.isbn === isbn);
  navigator.vibrate?.(ja ? [40, 60, 40] : 70);
  if (ja) { est.sessao = est.sessao.filter(s => s.dup !== isbn); est.sessao.unshift({ dup: isbn, id: ja.id }); atualizarSessao(); return true; }
  criar(isbn); return true;
}
async function criar(isbn, extra = {}) {
  const l = novo({ isbn, status: 'pendente', ...extra });
  est.sessao = est.sessao.filter(s => s.dup !== isbn); est.sessao.unshift({ id: l.id });
  if (!livros.some(x => x.id === l.id)) livros.push(l);
  try { await gravar(l); } catch (e) { return falhou(e); }
  atualizarSessao(); completar(l.id);
}
function atualizarSessao() {
  const u = $('#sessao'); if (!u) return;
  const n = est.sessao.filter(s => !s.dup).length;
  $('#nsessao').textContent = n ? (n === 1 ? '1 livro lido agora' : `${n} livros lidos agora`) : 'Aponte para o código de barras na contracapa';
  u.innerHTML = est.sessao.map(s => {
    const l = livros.find(x => x.id === s.id); if (!l) return '';
    if (s.dup) return `<li class="dup"><span class="tx"><b>${esc(comVol(l))}</b><span>Já está no acervo</span></span><button data-ex="${s.dup}">Adicionar outro exemplar</button></li>`;
    const t = buscando.has(l.id) ? 'Buscando dados' : l.status === 'pendente' ? 'As bases não responderam. Busque de novo depois.' : l.status === 'naoencontrado' ? 'Não está nas bases. Toque para preencher.' : [l.autor, edicao(l)].filter(Boolean).join(', ');
    return `<li><a href="#/livro/${esc(l.id)}"><i style="--c:${pano(l)}"></i><span class="tx"><b>${esc(comVol(l))}</b><span>${esc(t)}</span></span></a></li>`;
  }).join('');
}
function ler() {
  tela.innerHTML = `<div class="visor"><video id="v" playsinline muted></video><div class="mira"></div><p id="cam"></p><button id="luz" hidden>Lanterna</button></div>
  <div class="acoes"><label class="bt">Usar foto<input id="foto" type="file" accept="image/*" multiple hidden></label><button class="bt" id="dig">Digitar ISBN</button><a class="bt" href="#/novo">Sem ISBN</a></div>
  <form id="fd" hidden><input id="cod" inputmode="text" autocomplete="off" placeholder="10 ou 13 dígitos" aria-label="ISBN"><button class="bt forte">Adicionar</button></form>
  <h2 id="nsessao"></h2><ul id="sessao" class="lista"></ul>`;
  atualizarSessao();
  $('#sessao').onclick = e => { const b = e.target.closest('[data-ex]'); if (b) { const o = livros.find(l => l.isbn === b.dataset.ex); const c = { ...o }; ['id', 'criado', 'alterado', 'volume'].forEach(k => delete c[k]); const l = novo({ ...c, status: 'conferir', notas: '', extras: {} }); est.sessao = est.sessao.filter(s => s.dup !== b.dataset.ex); est.sessao.unshift({ id: l.id }); livros.push(l); gravar(l).then(atualizarSessao, falhou); } };
  $('#dig').onclick = () => { $('#fd').hidden = !$('#fd').hidden; if (!$('#fd').hidden) $('#cod').focus(); };
  $('#fd').onsubmit = e => { e.preventDefault(); if (!normalizar($('#cod').value)) return avisar('ISBN inválido. Confira os dígitos.'); registrar($('#cod').value); $('#cod').value = ''; };
  $('#foto').onchange = async e => {
    const fs = [...e.target.files]; e.target.value = '';
    for (const [i, f] of fs.entries()) {
      avisar(fs.length > 1 ? `Lendo foto ${i + 1} de ${fs.length}` : 'Lendo a foto', 60000);
      try { const c = await lerFoto(f), v = c.filter(normalizar); if (v.length) { v.forEach(registrar); avisar('Código lido'); } else if (c.length) registrar(c[0]); else avisar('Nenhum código encontrado na foto. Aproxime a câmera ou digite o ISBN.', 6000); }
      catch (x) { falhou(x); }
    }
  };
  let vivo = true, fluxo, ult = '', vezes = 0, visto = {};
  limparTela = () => { vivo = false; fluxo?.getTracks().forEach(t => t.stop()); };
  (async () => {
    const v = $('#v'), msg = $('#cam');
    try {
      if (!navigator.mediaDevices) throw new Error('sem câmera');
      fluxo = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
      if (!vivo) return fluxo.getTracks().forEach(t => t.stop());
      v.srcObject = fluxo; await v.play();
      const t = fluxo.getVideoTracks()[0], cap = t.getCapabilities?.() || {};
      if (cap.focusMode?.includes('continuous')) t.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
      if (cap.torch) { const b = $('#luz'); let on = false; b.hidden = false; b.onclick = () => { on = !on; t.applyConstraints({ advanced: [{ torch: on }] }); b.setAttribute('aria-pressed', on); }; }
    } catch (e) { if (vivo) msg.textContent = e.name === 'NotAllowedError' ? 'A câmera está bloqueada para este site. Libere nas permissões do navegador ou use uma foto.' : 'Câmera indisponível. Use uma foto ou digite o ISBN.'; return; }
    while (vivo) {
      try {
        const c = v.videoWidth ? (await lerQuadro(v))[0] : '';
        if (!vivo) break;
        // Exige duas leituras iguais e ignora o mesmo código enquanto ele continua na frente da câmera.
        if (c) { vezes = c === ult ? vezes + 1 : 1; ult = c; const ag = Date.now(), rec = ag - (visto[c] || 0) < 4000; if (vezes >= 2 || rec) { visto[c] = ag; if (!rec) registrar(c); } }
      } catch (e) { console.error(e); if (/wasm/i.test(e?.message)) { msg.textContent = 'O leitor não carregou. Conecte-se à internet e abra de novo.'; break; } }
      await new Promise(r => setTimeout(r, 120));
    }
  })();
}

/* ---------- Livro ---------- */
function ficha(id, fila) {
  const l = id ? livros.find(x => x.id === id) : novo({ status: 'ok' });
  if (!l) { tela.innerHTML = '<p class="vazio">Livro não encontrado. <a href="#/">Voltar ao acervo</a></p>'; return; }
  let capa = l.capa;
  const cols = [...new Set(livros.map(x => x.colecao).filter(Boolean))], extras = ajustes.campos || [];
  const inp = ([k, r, t, g], v, ex) => `<label class="${g || ''}">${esc(r)}${t === 'area' ? `<textarea name="${esc(k)}" rows="3">${esc(v)}</textarea>` : `<input name="${esc(k)}" ${ex ? 'data-ex' : ''} value="${esc(v)}" autocomplete="off" ${/^(ano|paginas|totalVolumes)$/.test(k) ? 'inputmode="numeric"' : ''} ${k === 'colecao' ? 'list="cols"' : ''}>`}</label>`;
  tela.innerHTML = `<header class="topo ficha"><div class="capa" id="capa"></div><div><h1>${id ? esc(comVol(l)) : 'Novo livro'}</h1><p>${fila ? `${fila} a conferir` : esc(l.autor || '')}</p>
  <label class="bt">${'Fotografar capa'}<input id="fc" type="file" accept="image/*" capture="environment" hidden></label></div></header>
  ${l.status === 'naoencontrado' ? '<p class="nota">As bases consultadas não têm este ISBN. Preencha o que quiser guardar.</p>' : l.fontes?.length ? `<p class="nota">Dados de ${esc(l.fontes.join(', '))}. Confira a edição, que costuma faltar.</p>` : ''}
  <form id="f" class="campos">${CAMPOS.map(c => inp(c, l[c[0]])).join('')}${extras.map(c => inp([c, c, 'text', 'l'], l.extras?.[c], true)).join('')}<datalist id="cols">${cols.map(c => `<option value="${esc(c)}">`).join('')}</datalist>
  <div class="fim"><button class="bt forte">${fila ? 'Salvar e ver o próximo' : 'Salvar'}</button>${id && l.isbn ? '<button type="button" class="bt" id="re">Buscar dados de novo</button>' : ''}${id ? '<button type="button" class="bt perigo" id="ap">Excluir</button>' : ''}</div></form>
  ${id && l.colecao ? `<details class="serie"><summary>Criar os outros volumes desta coleção</summary><p>Copia autor, editora, edição e ano para volumes sem código próprio.</p><form id="fs"><label>Do volume<input name="a" inputmode="numeric" value="${(numeroVolume(l.volume) || 1) + 1}"></label><label>Até o volume<input name="b" inputmode="numeric" value="${esc(l.totalVolumes || '')}"></label><button class="bt">Criar volumes</button></form></details>` : ''}`;
  const pinta = () => $('#capa').innerHTML = capaOk(capa) ? `<img src="${esc(capa)}" alt="Capa" referrerpolicy="no-referrer">` : `<i style="--c:${pano(l)}"></i>`; pinta();
  const coletar = () => { const m = { ...l, capa: capa || '', extras: { ...l.extras } }; for (const e of $('#f').elements) if (e.name) { const v = e.value.trim(); if ('ex' in e.dataset) m.extras[e.name] = v; else m[e.name] = v; } return m; };
  $('#fc').onchange = async e => { try { const b = await createImageBitmap(e.target.files[0], { imageOrientation: 'from-image' }), k = Math.min(1, 420 / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = b.width * k; c.height = b.height * k; c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); capa = c.toDataURL('image/jpeg', .72); pinta(); } catch (x) { falhou(x); } };
  $('#f').onsubmit = async e => {
    e.preventDefault(); const m = coletar();
    if (!m.titulo) return avisar('Informe ao menos o título.'), $('[name=titulo]').focus();
    if (m.isbn) { const n = normalizar(m.isbn); if (!n) return avisar('ISBN inválido. Confira os dígitos ou deixe em branco.'), $('[name=isbn]').focus(); m.isbn = n; }
    m.status = 'ok'; if (!id) livros.push(m);
    try { await gravar(m); } catch (x) { return falhou(x); }
    avisar('Livro salvo');
    if (fila) { const i = livros.findIndex(x => x.id === m.id); if (i >= 0) livros[i] = m; rota(); } else location.hash = '#/';
  };
  if ($('#re')) $('#re').onclick = async () => { const antes = l.status; avisar('Buscando dados', 15000); await completar(id); const d = livros.find(x => x.id === id); if (antes === 'ok' && d) await gravar({ ...d, status: 'ok' }); avisar(d?.fontes?.length ? 'Campos vazios completados' : 'Nenhuma base respondeu com este livro'); rota(); };
  if ($('#ap')) $('#ap').onclick = async () => { if (!confirm(`Excluir “${comVol(l)}” do acervo? Isso não pode ser desfeito.`)) return; try { await base.apagar(id); livros = livros.filter(x => x.id !== id); avisar('Livro excluído'); fila ? rota() : location.hash = '#/'; } catch (x) { falhou(x); } };
  if ($('#fs')) $('#fs').onsubmit = async e => {
    e.preventDefault(); const a = +e.target.a.value, b = +e.target.b.value;
    if (!(a > 0 && b >= a && b - a < 200)) return avisar('Informe um intervalo válido de volumes.');
    const tem = new Set(livros.filter(x => x.colecao === l.colecao).map(x => numeroVolume(x.volume))), ns = [];
    for (let i = a; i <= b; i++) if (!tem.has(i)) { const c = coletar(); ns.push({ ...c, ...novo(), status: 'conferir', isbn: '', volume: String(i), notas: '', extras: {}, capa: '', paginas: '' }); }
    try { if (ns.length) await gravar(...ns); avisar(ns.length ? `${ns.length} volumes criados` : 'Esses volumes já existem'); } catch (x) { falhou(x); }
  };
}
function conferir() {
  const f = livros.filter(l => l.status !== 'ok').sort((a, b) => a.criado - b.criado);
  if (!f.length) { avisar('Tudo conferido'); location.replace('#/'); return; }
  ficha(f[0].id, f.length); scrollTo(0, 0);
}

/* ---------- Coleções ---------- */
function colecoes() {
  const g = {}; livros.forEach(l => l.colecao && (g[l.colecao] ||= []).push(l));
  const ks = Object.keys(g).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  tela.innerHTML = `<header class="topo"><h1>Coleções</h1></header>` + (ks.map(k => {
    const ls = g[k].sort((a, b) => (numeroVolume(a.volume) || 0) - (numeroVolume(b.volume) || 0)), ns = new Set(ls.map(l => numeroVolume(l.volume)).filter(Boolean));
    const tot = Math.min(500, Math.max(0, ...ns, ...ls.map(l => +l.totalVolumes || 0))), falta = []; for (let i = 1; i <= tot; i++) if (!ns.has(i)) falta.push(i);
    const informado = ls.some(l => +l.totalVolumes);
    return `<section class="col"><h2>${esc(k)}</h2><p>${ls.length === 1 ? '1 volume' : ls.length + ' volumes'}. ${falta.length ? `<strong>${falta.length > 1 ? 'Faltam os volumes' : 'Falta o volume'} ${falta.join(', ')}.</strong>` : informado && tot ? 'Coleção completa.' : ''}</p><div class="prat">${ls.map(lombada).join('')}</div></section>`;
  }).join('') || '<p class="vazio">Nenhuma coleção ainda. Preencha o campo Coleção na ficha de um livro para agrupar os volumes aqui.</p>');
}

/* ---------- Ajustes ---------- */
function baixar(nomeArq, txt, tipo) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: tipo })); a.download = nomeArq; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
const dia = () => new Date().toLocaleDateString('sv-SE');
function csv() {
  const ex = [...new Set([...(ajustes.campos || []), ...livros.flatMap(l => Object.keys(l.extras || {}))])], c = CAMPOS;
  const q = v => { v = String(v ?? ''); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return `"${v.replace(/"/g, '""')}"`; };
  return '\ufeff' + [[...c.map(x => x[1]), ...ex].map(q).join(';'), ...livros.map(l => [...c.map(x => l[x[0]]), ...ex.map(e => l.extras?.[e])].map(q).join(';'))].join('\r\n');
}
function telaAjustes() {
  const cs = ajustes.campos || [];
  tela.innerHTML = `<header class="topo"><h1>Ajustes</h1></header>
  <section class="bloco"><h2>Onde os livros ficam</h2>${!cfg.firebase ? '<p>Só neste aparelho. A nuvem ainda não foi configurada, então outro celular ou computador não verá estes livros.</p>' :
    `<p>Na nuvem, na conta ${esc(usuario?.email)}. Também há uma cópia neste aparelho para uso sem internet.</p>${est.pendLocal ? `<button class="bt forte" id="env">Enviar ${est.pendLocal} livros deste aparelho para a nuvem</button>` : ''}<button class="bt" id="sair">Sair da conta</button>`}</section>
  <section class="bloco"><h2>Campos extras</h2><p>Aparecem na ficha de todos os livros. Exemplos: Posição na estante, Lido.</p><ul class="tags">${cs.map((c, i) => `<li>${esc(c)}<button data-i="${i}" aria-label="Remover ${esc(c)}">Remover</button></li>`).join('')}</ul>
  <form id="fc"><input name="n" maxlength="40" placeholder="Nome do campo" aria-label="Nome do campo"><button class="bt">Adicionar campo</button></form></section>
  <section class="bloco"><h2>Cópia de segurança</h2><p>A planilha abre no Excel. A cópia completa serve para restaurar o acervo, com capas e anotações.</p><div class="acoes"><button class="bt" id="csv">Baixar planilha</button><button class="bt" id="js">Baixar cópia completa</button><label class="bt">Restaurar cópia<input id="imp" type="file" accept=".json,application/json" hidden></label></div></section>`;
  $('#fc').onsubmit = async e => { e.preventDefault(); const n = e.target.n.value.trim(); if (!n) return; if ([...cs, ...CAMPOS.map(c => c[1])].some(c => chave(c) === chave(n))) return avisar('Esse campo já existe.'); await base.ajustar({ campos: [...cs, n] }); ajustes = { ...ajustes, campos: [...cs, n] }; telaAjustes(); };
  tela.querySelectorAll('[data-i]').forEach(b => b.onclick = async () => { if (!confirm(`Tirar o campo “${cs[b.dataset.i]}” das fichas? O que já foi preenchido continua guardado.`)) return; const n = cs.filter((_, i) => i != b.dataset.i); await base.ajustar({ campos: n }); ajustes = { ...ajustes, campos: n }; telaAjustes(); });
  $('#csv').onclick = () => baixar(`biblioteca-${dia()}.csv`, csv(), 'text/csv;charset=utf-8');
  $('#js').onclick = () => baixar(`biblioteca-${dia()}.json`, JSON.stringify({ versao: 1, ajustes, livros }, null, 1), 'application/json');
  $('#imp').onchange = async e => {
    try {
      const j = JSON.parse(await e.target.files[0].text()), ls = (j.livros || []).filter(l => l && typeof l.id === 'string' && /^[\w-]{8,64}$/.test(l.id));
      if (!ls.length) return avisar('Este arquivo não é uma cópia da biblioteca.');
      if (!confirm(`Restaurar ${ls.length} livros? Os que já existem serão substituídos pela versão da cópia.`)) return;
      await base.salvar(...ls.map(l => ({ ...novo(), ...l }))); if (j.ajustes?.campos) await base.ajustar({ campos: [...new Set([...cs, ...j.ajustes.campos])] }); avisar(`${ls.length} livros restaurados`);
    } catch (x) { x instanceof SyntaxError ? avisar('Este arquivo não é uma cópia da biblioteca.') : falhou(x); }
  };
  if ($('#sair')) $('#sair').onclick = () => N.sair();
  if ($('#env')) $('#env').onclick = async e => { e.target.disabled = true; e.target.textContent = 'Enviando'; try { const ls = await livrosDoAparelho(); await base.enviar(ls); await limparAparelho(ls.map(l => l.id)); est.pendLocal = 0; avisar(`${ls.length} livros enviados`); } catch (x) { falhou(x); } telaAjustes(); };
}

/* ---------- Rotas ---------- */
const ABAS = [['#/', 'Acervo'], ['#/ler', 'Ler código'], ['#/colecoes', 'Coleções'], ['#/ajustes', 'Ajustes']];
let telaAtual;
function rota() {
  limparTela(); limparTela = () => {};
  const h = location.hash || '#/', [, r, id] = h.split('/'); telaAtual = r || '';
  menu.innerHTML = ABAS.map(([u, n]) => `<a href="${u}" ${u === h ? 'aria-current="page"' : ''}>${n}</a>`).join('');
  ({ '': acervo, ler, colecoes, ajustes: telaAjustes, novo: () => ficha(), conferir, livro: () => ficha(id) }[telaAtual] || acervo)();
  if (telaAtual !== '') scrollTo(0, 0);
}
let pronto = false;
function mudou(ls, a) {
  livros = [...ls]; ajustes = a || {};
  if (!pronto) { pronto = true; rota(); return; }
  if (telaAtual === '') lista(); else if (telaAtual === 'ler') atualizarSessao(); else if (telaAtual === 'colecoes') colecoes();
  // Fichas e Ajustes não são redesenhados, para não apagar o que está sendo digitado.
}
async function login(u) {
  base?.parar?.(); limparTela(); limparTela = () => {}; usuario = u; pronto = false; livros = [];
  if (u) { est.pendLocal = (await livrosDoAparelho()).length; base = N.nuvem(u.uid, falhou); return base.iniciar(mudou); }
  menu.innerHTML = ''; telaAtual = 'entrar';
  tela.innerHTML = '<section class="entrada"><h1>Minha biblioteca</h1><p>Entre para ver o acervo neste aparelho.</p><button class="bt forte" id="en">Entrar com Google</button></section>';
  $('#en').onclick = () => N.entrar().catch(e => /popup-closed|cancelled/.test(e.code) || falhou(e));
}
addEventListener('hashchange', () => pronto && rota());
addEventListener('online', () => pronto && completarPendentes());
(async () => {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(console.error);
  navigator.storage?.persist?.();
  if (cfg.firebase) { N = await import('./nuvem.js'); N.conectar(cfg.firebase, u => login(u).catch(falhou)); }
  else { base = local(); await base.iniciar(mudou); }
})().catch(e => { tela.innerHTML = '<p class="vazio">O aplicativo não abriu. Recarregue a página.</p>'; falhou(e); });
