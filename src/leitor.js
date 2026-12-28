import { prepareZXingModule, readBarcodes } from 'zxing-wasm/reader';
prepareZXingModule({ overrides: { locateFile: (p, pre) => p.endsWith('.wasm') ? new URL('zxing_reader.wasm', document.baseURI).href : pre + p } });
const OP = { formats: ['EAN13'], tryHarder: true, maxNumberOfSymbols: 4 };
const tela = document.createElement('canvas'), cx = tela.getContext('2d', { willReadFrequently: true });
async function trecho(img, x, y, w, h, max) {
  const e = Math.min(1, max / Math.max(w, h));
  tela.width = Math.round(w * e); tela.height = Math.round(h * e);
  cx.drawImage(img, x, y, w, h, 0, 0, tela.width, tela.height);
  const r = await readBarcodes(cx.getImageData(0, 0, tela.width, tela.height), OP);
  return r.filter(b => b.isValid !== false && b.text).map(b => b.text);
}
export const lerQuadro = v => trecho(v, v.videoWidth * .05, v.videoHeight * .2, v.videoWidth * .9, v.videoHeight * .6, 1280);
// Foto: tenta a imagem inteira e, se não achar, varre por partes sobrepostas.
export async function lerFoto(arquivo) {
  const img = await createImageBitmap(arquivo, { imageOrientation: 'from-image' });
  const W = img.width, H = img.height;
  try {
    for (const m of [1600, 900]) { const r = await trecho(img, 0, 0, W, H, m); if (r.length) return [...new Set(r)]; }
    for (const f of [.6, .42, .3]) {
      const w = W * f, h = H * f, n = Math.ceil((1 - f) / (f * .4)), achados = new Set();
      for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++)
        for (const t of await trecho(img, (W - w) * i / n, (H - h) * j / n, w, h, 1000)) achados.add(t);
      if (achados.size) return [...achados];
    }
    return [];
  } finally { img.close(); }
}
