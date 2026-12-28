// Câmera para a capa: moldura na proporção de um livro, recorte automático e prévia. Devolve a imagem ou null.
import { reduzirFoto } from './visual.js';

export function pedirCapa(avisar) {
  return new Promise(resolver => {
    const volta = document.activeElement, d = document.createElement('div'); d.className = 'cam'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', 'Fotografar capa');
    d.innerHTML = `<div class="cvis"><video playsinline muted></video><div class="mold"></div><img alt="Prévia da capa" hidden></div><p aria-live="polite">Encaixe a capa na moldura</p>
    <div class="cb"><button type="button" class="bt" data-k="sair">Cancelar</button><button type="button" class="bt forte" data-k="foto" disabled>Fotografar</button><label class="bt">Galeria<input type="file" accept="image/*" hidden></label></div>
    <div class="cb" hidden><button type="button" class="bt" data-k="outra">Tirar outra</button><button type="button" class="bt forte" data-k="usar">Usar esta capa</button></div>`;
    document.body.append(d);
    const q = s => d.querySelector(s), v = q('video'), m = q('.mold'), img = q('img'), msg = q('p'), [b1, b2] = d.querySelectorAll('.cb');
    let fluxo, res = null, viva = true, saida = null;
    const parar = () => { fluxo?.getTracks().forEach(t => t.stop()); fluxo = null; };
    // O botão Voltar fecha só a câmera, sem fechar o livro por baixo.
    const aoVoltar = e => { e.stopImmediatePropagation(); viva = false; parar(); removeEventListener('popstate', aoVoltar, true); removeEventListener('keydown', tecla, true); d.remove(); volta?.focus?.({ preventScroll: true }); resolver(saida); };
    const tecla = e => { if (e.key === 'Escape') { e.stopImmediatePropagation(); fechar(null); } };
    const fechar = r => { saida = r; history.back(); };
    history.pushState({ camera: 1 }, ''); addEventListener('popstate', aoVoltar, true); addEventListener('keydown', tecla, true);
    async function ligar() {
      try {
        if (!navigator.mediaDevices) throw new Error();
        const f = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
        if (!viva) return f.getTracks().forEach(t => t.stop());
        fluxo = f; v.srcObject = f; await v.play(); q('[data-k=foto]').disabled = false; q('[data-k=foto]').focus();
      } catch (e) { if (!viva) return; m.hidden = true; msg.textContent = e?.name === 'NotAllowedError' ? 'A câmera está bloqueada para este site. Libere nas permissões do navegador ou use a galeria.' : 'Câmera indisponível neste aparelho. Use a galeria.'; }
    }
    function mostrar(u) { res = u; img.src = u; img.hidden = false; m.hidden = v.hidden = true; b1.hidden = true; b2.hidden = false; msg.textContent = 'Ficou boa?'; q('[data-k=usar]').focus(); }
    function fotografar() {
      const r = v.getBoundingClientRect(), g = m.getBoundingClientRect(), k = Math.max(r.width / v.videoWidth, r.height / v.videoHeight);
      const x = (g.left - r.left - (r.width - v.videoWidth * k) / 2) / k, y = (g.top - r.top - (r.height - v.videoHeight * k) / 2) / k, w = g.width / k, h = g.height / k;
      const c = document.createElement('canvas'), e = Math.min(1, 640 / h); c.width = Math.round(w * e); c.height = Math.round(h * e);
      c.getContext('2d').drawImage(v, x, y, w, h, 0, 0, c.width, c.height); mostrar(c.toDataURL('image/jpeg', .78));
    }
    d.onclick = e => {
      const k = e.target.closest('[data-k]')?.dataset.k;
      if (k === 'sair') fechar(null); else if (k === 'foto') fotografar(); else if (k === 'usar') fechar(res);
      else if (k === 'outra') { res = null; img.hidden = true; m.hidden = v.hidden = false; b1.hidden = false; b2.hidden = true; msg.textContent = 'Encaixe a capa na moldura'; if (!fluxo) ligar(); }
    };
    q('input').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (f) try { mostrar(await reduzirFoto(f)); } catch { avisar('Não foi possível abrir esta imagem. Escolha outra.'); } };
    ligar();
  });
}
