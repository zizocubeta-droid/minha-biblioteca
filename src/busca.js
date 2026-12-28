import { para10 } from './isbn.js';
async function json(url) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 12000);
  try {
    const r = await fetch(url, { signal: c.signal });
    if (r.status === 404 || r.status === 400) return null;
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}
const ano = s => (String(s || '').match(/\b(1[4-9]|20)\d\d\b/) || [''])[0];
const limpo = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v != null && v !== ''));
function caixa(s, nome) {
  s = String(s || '').trim().replace(/\s+/g, ' ');
  if (!s || s !== s.toUpperCase() || s.length < 4) return s;
  s = s.toLowerCase();
  return nome ? s.replace(/(^|[\s.'-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()).replace(/ (De|Da|Do|Das|Dos|E) /g, m => m.toLowerCase())
    : s[0].toUpperCase() + s.slice(1);
}
const texto = s => String(s || '').replace(/<br\s*\/?>|<\/p>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/[ \t]+/g, ' ').replace(/\n{2,}/g, '\n').trim().slice(0, 4000);
const autores = a => (a || []).map(x => caixa(x, true)).filter(Boolean).join('; ');
const fontes = {
  async 'BrasilAPI'(i) {
    const b = await json(`https://brasilapi.com.br/api/isbn/v1/${i}`); if (!b?.title) return null;
    return limpo({ titulo: caixa(b.title), subtitulo: caixa(b.subtitle), autor: autores(b.authors), editora: caixa(b.publisher, true), ano: ano(b.year), paginas: b.page_count || '', assunto: (b.subjects || []).slice(0, 3).join('; '), capa: b.cover_url, sinopse: texto(b.synopsis) });
  },
  async 'Google Books'(i) {
    const k = window.BIBLIOTECA_CONFIG?.googleBooksKey;
    const g = await json(`https://www.googleapis.com/books/v1/volumes?q=isbn:${i}${k ? '&key=' + encodeURIComponent(k) : ''}`);
    const i10 = para10(i);
    const v = g?.items?.map(x => x.volumeInfo).find(x => x.industryIdentifiers?.some(d => d.identifier === i || d.identifier === i10));
    if (!v?.title) return null;
    return limpo({ titulo: caixa(v.title), subtitulo: caixa(v.subtitle), autor: autores(v.authors), editora: v.publisher, ano: ano(v.publishedDate), paginas: v.pageCount || '', assunto: (v.categories || []).join('; '), idioma: v.language, sinopse: texto(v.description), capa: v.imageLinks?.thumbnail?.replace(/^http:/, 'https:') });
  },
  async 'Open Library'(i) {
    const d = (await json(`https://openlibrary.org/api/books?bibkeys=ISBN:${i}&format=json&jscmd=data`))?.['ISBN:' + i]; if (!d?.title) return null;
    return limpo({ titulo: caixa(d.title), subtitulo: caixa(d.subtitle), autor: autores(d.authors?.map(a => a.name)), editora: d.publishers?.[0]?.name, ano: ano(d.publish_date), paginas: d.number_of_pages || '', assunto: (d.subjects || []).slice(0, 3).map(s => s.name).join('; '), capa: d.cover?.medium?.replace(/^http:/, 'https:') });
  }
};
// Consulta as três bases e completa os campos que faltam em uma com os da outra.
export async function buscar(isbn) {
  const br = /^978(85|65)/.test(isbn);
  const ordem = br ? ['BrasilAPI', 'Google Books', 'Open Library'] : ['Google Books', 'Open Library', 'BrasilAPI'];
  const res = await Promise.allSettled(ordem.map(n => fontes[n](isbn)));
  const dados = {}, usadas = [], falhas = [];
  res.forEach((r, k) => {
    if (r.status === 'rejected') return falhas.push(ordem[k]);
    if (!r.value) return;
    usadas.push(ordem[k]);
    for (const c in r.value) if (!dados[c]) { dados[c] = r.value[c]; if (c === 'sinopse') dados.sinopseFonte = ordem[k]; }
  });
  const tit = `${dados.titulo || ''} ${dados.subtitulo || ''}`;
  const ed = tit.match(/(\d{1,3})\s*[ªºa]?\.?\s*ed(?:i[cç][aã]o|\b)/i); if (ed) dados.edicao = ed[1];
  const vol = tit.match(/\b(?:vol(?:ume)?|v)\b\.?\s*(\d{1,3}|[IVXLC]+)\b/i); if (vol) dados.volume = vol[1];
  // Volume e edição já têm campo próprio: saem do título.
  if (dados.titulo) {
    const t = dados.titulo.replace(/[\s,:;–-]*\(?\d{1,3}\s*[ªºa]?\.?\s*ed(?:i[cç][aã]o|\b)\.?\)?/i, '').replace(/[\s,:;–-]*\(?\b(?:vol(?:ume)?|v)\b\.?\s*(?:\d{1,3}|[IVXLC]+)\b\)?/i, '').trim();
    if (t) dados.titulo = t.replace(/\s+[-–—]\s+/, ': ');
  }
  // O Google sem chave costuma recusar por cota; sozinho, isso não deixa o livro pendente.
  const pendente = falhas.length === ordem.length || falhas.some(f => f !== 'Google Books');
  return { pendente, achou: usadas.length > 0, dados, fontes: usadas, falhas };
}
