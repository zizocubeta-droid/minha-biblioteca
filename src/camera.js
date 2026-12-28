// Câmera da capa: acha as bordas ao vivo, fotografa sozinha quando firma, endireita e ajusta a luz. Devolve a imagem ou null.
import { detectar, endireitar } from './recorte.js';
const aux = document.createElement('canvas'), ax = aux.getContext('2d', { willReadFrequently: true });
function procurar(fonte, max = 320) {
  const k = Math.min(1, max / Math.max(fonte.width, fonte.height)); aux.width = Math.round(fonte.width * k); aux.height = Math.round(fonte.height * k);
  ax.drawImage(fonte, 0, 0, aux.width, aux.height); return detectar(ax.getImageData(0, 0, aux.width, aux.height).data, aux.width, aux.height);
}
const area = q => Math.abs(q.reduce((s, p, i) => { const n = q[(i + 1) % 4]; return s + p[0] * n[1] - n[0] * p[1]; }, 0)) / 2;
const TUDO = [[0, 0], [1, 0], [1, 1], [0, 1]];
export function pedirCapa(avisar) {
  return new Promise(resolver => {
    const volta = document.activeElement, d = document.createElement('div'); d.className = 'cam'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', 'Fotografar capa');
    const bt = (k, t, f) => `<button type="button" class="bt ${f ? 'forte' : ''}" data-k="${k}">${t}</button>`;
    d.innerHTML = `<div class="cvis"><video playsinline muted></video><div class="mold"></div><svg class="cont" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polygon points=""/></svg><img class="prev" alt="Prévia da capa" hidden><div class="ajt" hidden><canvas></canvas><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polygon points=""/></svg>${['superior esquerdo', 'superior direito', 'inferior direito', 'inferior esquerdo'].map((n, i) => `<button type="button" class="alca" data-i="${i}" aria-label="Canto ${n}: arraste ou use as setas"></button>`).join('')}</div></div>
    <p aria-live="polite"></p>
    <div class="cb" data-m="viva">${bt('sair', 'Cancelar')}${bt('foto', 'Fotografar', 1)}<label class="bt">Galeria<input type="file" accept="image/*" hidden></label></div>
    <div class="cb" data-m="previa" hidden>${bt('outra', 'Tirar outra')}${bt('ajustar', 'Ajustar')}${bt('usar', 'Usar capa', 1)}</div>
    <div class="cb" data-m="ajuste" hidden>${bt('auto', 'Automático')}${bt('pronto', 'Pronto', 1)}</div>`;
    document.body.append(d);
    const q = s => d.querySelector(s), v = q('video'), mold = q('.mold'), pol = q('.cont polygon'), prev = q('.prev'), aj = q('.ajt'), tela = aj.querySelector('canvas'), msg = q('p'), foto = document.createElement('canvas');
    let fluxo, res = null, viva = true, saida = null, modo = 'viva', cantos = null, vistos = [], espera = 0, ultimo = null, perdidas = 0;
    q('[data-k=foto]').disabled = true;
    const falar = t => { if (msg.textContent !== t) msg.textContent = t; };
    const pontos = c => c.map(p => (p[0] * 100).toFixed(2) + ',' + (p[1] * 100).toFixed(2)).join(' ');
    const parar = () => { fluxo?.getTracks().forEach(t => t.stop()); fluxo = null; };
    const aoVoltar = e => { e.stopImmediatePropagation(); viva = false; parar(); removeEventListener('popstate', aoVoltar, true); removeEventListener('keydown', tecla, true); d.remove(); volta?.focus?.({ preventScroll: true }); resolver(saida); };
    const tecla = e => { if (e.key === 'Escape') { e.stopImmediatePropagation(); fechar(null); } };
    const fechar = r => { saida = r; history.back(); };
    history.pushState({ camera: 1 }, ''); addEventListener('popstate', aoVoltar, true); addEventListener('keydown', tecla, true);
    function ir(m) {
      modo = m; for (const b of d.querySelectorAll('.cb')) b.hidden = b.dataset.m !== m;
      v.hidden = m !== 'viva'; mold.hidden = m !== 'viva' || !fluxo; q('.cont').style.display = m === 'viva' ? '' : 'none'; prev.hidden = m !== 'previa'; aj.hidden = m !== 'ajuste';
      if (m === 'viva') { perdidas = 0; vistos = []; ultimo = null; pol.setAttribute('points', ''); falar(fluxo ? 'Procurando a capa' : msg.textContent); }
    }
    // Copia só a parte do vídeo que aparece na tela.
    function quadro(c, max) {
      const r = v.getBoundingClientRect(), k = Math.max(r.width / v.videoWidth, r.height / v.videoHeight), w = r.width / k, h = r.height / k, e = Math.min(1, max / Math.max(w, h));
      c.width = Math.round(w * e); c.height = Math.round(h * e); c.getContext('2d', { willReadFrequently: true }).drawImage(v, (v.videoWidth - w) / 2, (v.videoHeight - h) / 2, w, h, 0, 0, c.width, c.height); return c;
    }
    async function ligar() {
      falar('Abrindo a câmera');
      try {
        if (!navigator.mediaDevices) throw new Error();
        const f = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
        if (!viva) return f.getTracks().forEach(t => t.stop());
        fluxo = f; v.srcObject = f; await v.play(); const t = f.getVideoTracks()[0]; if (t.getCapabilities?.().focusMode?.includes('continuous')) t.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
        q('[data-k=foto]').disabled = false; espera = Date.now() + 700; if (modo === 'viva') ir('viva'); vigiar();
      } catch (e) { if (!viva) return; mold.hidden = true; falar(e?.name === 'NotAllowedError' ? 'A câmera está bloqueada para este site. Libere nas permissões do navegador ou use a galeria.' : 'Câmera indisponível neste aparelho. Use a galeria.'); }
    }
    const pq = document.createElement('canvas');
    async function vigiar() {
      while (viva && fluxo) {
        if (modo === 'viva' && v.videoWidth) {
          const r = procurar(quadro(pq, 320)), c = r?.cantos, cx = c && c.reduce((s, p) => s + p[0], 0) / 4, cy = c && c.reduce((s, p) => s + p[1], 0) / 4;
          const bom = c && r.nota > 2.55 && area(c) > .16 && Math.abs(cx - .5) < .22 && Math.abs(cy - .5) < .22;
          if (bom) {
            perdidas = 0;
            const des = ultimo ? Math.max(...c.map((p, i) => Math.hypot(p[0] - ultimo[i][0], p[1] - ultimo[i][1]))) : 1; ultimo = c;
            vistos = des < .022 ? [...vistos, 1] : []; pol.setAttribute('points', pontos(c)); mold.hidden = true; falar(vistos.length ? 'Capa encontrada. Segure firme' : 'Capa encontrada');
            if (vistos.length >= 5 && Date.now() > espera) { navigator.vibrate?.(60); fotografar(); }
          } else { ultimo = null; vistos = []; pol.setAttribute('points', ''); mold.hidden = false; falar(++perdidas > 22 ? 'Afaste um pouco: a capa inteira precisa aparecer, com um pouco de fundo em volta' : 'Procurando a capa'); }
        }
        await new Promise(r => setTimeout(r, 90));
      }
    }
    function recortar() {
      const o = endireitar(foto.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, foto.width, foto.height), cantos), c = document.createElement('canvas'); c.width = o.width; c.height = o.height;
      c.getContext('2d').putImageData(new ImageData(o.data, o.width, o.height), 0, 0); res = c.toDataURL('image/jpeg', .8); prev.src = res; ir('previa'); q('[data-k=usar]').focus();
    }
    function fotografar() {
      const m = mold.hidden ? null : mold.getBoundingClientRect(), r = v.getBoundingClientRect(); quadro(foto, 1600);
      const a = procurar(foto, 400); cantos = a?.cantos || ultimo;
      if (cantos) { recortar(); falar('Capa recortada. Ficou boa?'); }
      else { cantos = m ? [[m.left, m.top], [m.right, m.top], [m.right, m.bottom], [m.left, m.bottom]].map(([x, y]) => [(x - r.left) / r.width, (y - r.top) / r.height]) : TUDO.map(p => [...p]); recortar(); falar('Não achei as bordas com certeza. Toque em Ajustar para corrigir.'); }
    }
    function ajustar() {
      ir('ajuste'); const e = Math.min(1, 1000 / Math.max(foto.width, foto.height)); tela.width = foto.width * e; tela.height = foto.height * e; tela.getContext('2d').drawImage(foto, 0, 0, tela.width, tela.height);
      const cx = q('.cvis').getBoundingClientRect(), k = Math.min((cx.width - 48) / foto.width, (cx.height - 48) / foto.height); aj.style.width = foto.width * k + 'px'; aj.style.height = foto.height * k + 'px'; falar('Arraste os cantos até as pontas da capa'); alcas();
    }
    const alcas = () => { d.querySelectorAll('.alca').forEach((a, i) => { a.style.left = cantos[i][0] * 100 + '%'; a.style.top = cantos[i][1] * 100 + '%'; }); aj.querySelector('polygon').setAttribute('points', pontos(cantos)); };
    const lim = n => Math.min(1, Math.max(0, n));
    let pega = null;
    aj.addEventListener('pointerdown', e => { const a = e.target.closest('.alca'); if (!a) return; e.preventDefault(); const i = +a.dataset.i, r = aj.getBoundingClientRect(); pega = { i, dx: cantos[i][0] - (e.clientX - r.left) / r.width, dy: cantos[i][1] - (e.clientY - r.top) / r.height }; aj.setPointerCapture(e.pointerId); a.focus(); });
    aj.addEventListener('pointermove', e => { if (!pega) return; const r = aj.getBoundingClientRect(); cantos = cantos.map((p, i) => i === pega.i ? [lim((e.clientX - r.left) / r.width + pega.dx), lim((e.clientY - r.top) / r.height + pega.dy)] : p); alcas(); });
    for (const t of ['pointerup', 'pointercancel']) aj.addEventListener(t, () => { pega = null; });
    aj.addEventListener('keydown', e => { const a = e.target.closest('.alca'), m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!a || !m) return; e.preventDefault(); e.stopPropagation(); cantos = cantos.map((p, i) => i === +a.dataset.i ? [lim(p[0] + m[0] * .005), lim(p[1] + m[1] * .005)] : p); alcas(); });
    d.onclick = e => {
      const k = e.target.closest('[data-k]')?.dataset.k;
      if (k === 'sair') fechar(null); else if (k === 'foto') fotografar(); else if (k === 'usar') fechar(res); else if (k === 'ajustar') ajustar();
      else if (k === 'auto') { const a = procurar(foto, 400); if (a) { cantos = a.cantos; alcas(); } else falar('Não achei as bordas. Arraste os cantos.'); }
      else if (k === 'pronto') { if (area(cantos) < .01) return falar('Afaste mais os cantos'); recortar(); falar('Ficou boa?'); }
      else if (k === 'outra') { res = null; espera = Date.now() + 2500; ir('viva'); if (!fluxo) ligar(); }
    };
    q('input').onchange = async e => {
      const f = e.target.files[0]; e.target.value = ''; if (!f) return;
      try {
        const b = await createImageBitmap(f, { imageOrientation: 'from-image' }), k = Math.min(1, 1600 / Math.max(b.width, b.height)); foto.width = b.width * k; foto.height = b.height * k; foto.getContext('2d', { willReadFrequently: true }).drawImage(b, 0, 0, foto.width, foto.height); b.close();
        const a = procurar(foto, 400); cantos = a?.cantos || TUDO.map(p => [...p]); recortar(); falar(a ? 'Capa recortada. Ficou boa?' : 'Usei a foto inteira. Toque em Ajustar para recortar.');
      } catch (x) { console.error(x); avisar('Não foi possível abrir esta imagem. Escolha outra.'); }
    };
    ligar();
  });
}
