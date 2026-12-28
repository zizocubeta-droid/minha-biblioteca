import { numeroVolume } from './isbn.js';
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
export const chave = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const hs = s => { let h = 9; for (const c of String(s)) h = (h * 33 + c.charCodeAt(0)) >>> 0; return h; };
export const capaOk = u => /^(https:\/\/|data:image\/)/.test(u || '');
// f: fundo do palco, t: tinta sobre o fundo, c: [capa, escuro, texto, detalhe 1, detalhe 2]
export const A={
 j:{n:'Jurídico',f:'#E2BB73',t:'#132930',c:[['#235E67','#1A4950','#FFFFFF','#E2BB73','#ECBDC7'],['#1A3E48','#122D35','#E2BB73','#C2444A','#317D87'],['#367D85','#2A666D','#FFFFFF','#132930','#E2BB73']]},
 n:{n:'Literatura nacional',f:'#EFC6CF',t:'#3A1115',c:[['#C2444A','#A2353B','#FFFFFF','#E2BB73','#3A1115'],['#8F2F38','#70232B','#F5DAAD','#ECBDC7','#C2444A'],['#CE6167','#AF4C53','#270B0E','#FFFFFF','#E2BB73']]},
 e:{n:'Literatura estrangeira',f:'#502131',t:'#F6D5DD',c:[['#ECBDC7','#D59DAA','#441727','#C2444A','#235E67'],['#DA9EAD','#C08392','#35101D','#FFFFFF','#502131'],['#F6DBE1','#E2BAC3','#502131','#E2BB73','#C2444A']]},
 o:{n:'Outros',f:'#C5E2EE',t:'#163222',c:[['#4E8462','#3C694D','#FFFFFF','#E2BB73','#163222'],['#2A5D44','#1D4733','#DCEECC','#ECBDC7','#4E8462'],['#76A983','#5F8F6C','#163222','#FFFFFF','#163222']]}
};
// Livro como a estante o enxerga
export const ver = l => ({ id: l.id, l, a: A[l.area] ? l.area : 'o', t: l.titulo || (l.isbn ? 'ISBN ' + l.isbn : 'Sem título'), u: l.autor || '',
  d: [l.edicao && (/^\d+$/.test(l.edicao) ? l.edicao + 'ª edição' : l.edicao), l.ano].filter(Boolean).join(', '), p: +l.paginas || 280, c: l.colecao || '', v: numeroVolume(l.volume) || l.volume || '' });
export const cor = b => A[b.a].c[hs(b.c || b.t) % 3];
export const nome = b => b.t + (b.v ? ', vol. ' + b.v : '');
function linhas(t,m){const r=[];for(const p of t.split(' ')){const u=r.length-1;if(u>=0&&(r[u]+' '+p).length<=m)r[u]+=' '+p;else r.push(p)}return r}
export function arte(b){const[c,d,x,k,q]=cor(b),h=hs(b.t),L=linhas(b.t,Math.max(9,...b.t.split(' ').map(p=>p.length))),mx=Math.max(...L.map(l=>l.length)),fs=Math.min(37,Math.floor(300/mx),Math.floor(128/L.length));let g='';
 if(b.v)g=`<circle cx="118" cy="206" r="78" fill="${k}"/><text x="118" y="258" text-anchor="middle" font-size="150" font-weight="900" fill="${c}">${b.v}</text>`;
 else switch(h%7){
 case 0:for(let i=5;i>0;i--)g+=`<circle cx="200" cy="294" r="${i*31}" fill="${[k,c,q,c,k][5-i]}"/>`;break;
 case 1:for(let i=0;i<8;i++)g+=`<rect x="${i*25}" y="${294-[60,95,130,150,112,146,84,120][(i+h)%8]}" width="25" height="160" fill="${[k,q,x,k,d,q,k,x][i]}"/>`;break;
 case 2:g=`<path d="M0 294V166a64 64 0 0 1 128 0v128z" fill="${k}"/><path d="M72 294V214a64 64 0 0 1 128 0v80z" fill="${q}"/><path d="M72 294v-80a64 64 0 0 1 56-63.500V294z" fill="${x}"/>`;break;
 case 3:for(let i=0;i<12;i++){const X=i%4*50,Y=144+(i/4|0)*50;g+=(h>>i)&1?`<path d="M${X} ${Y}h50a50 50 0 0 1-50 50z" fill="${k}"/>`:`<path d="M${X+50} ${Y+50}h-50a50 50 0 0 1 50-50z" fill="${q}"/>`}break;
 case 4:g=`<circle cx="132" cy="186" r="46" fill="${k}"/><path d="M0 238q50-44 100 0t100 0v56H0z" fill="${q}"/><path d="M0 264q50-34 100 0t100 0v30H0z" fill="${d}"/>`;break;
 case 5:g=`<path d="M0 294L200 134v160z" fill="${k}"/><path d="M0 294L200 214v80z" fill="${q}"/><circle cx="58" cy="184" r="26" fill="${x}"/>`;break;
 default:g=`<path d="M16 214q84-92 168 0q-84 92-168 0z" fill="${x}"/><circle cx="100" cy="214" r="42" fill="${k}"/><circle cx="100" cy="214" r="19" fill="${q}"/>`}
 return `<svg viewBox="0 0 200 294" preserveAspectRatio="none" aria-hidden="true" font-family="Archivo,Arial Narrow,Arial,sans-serif"><rect width="200" height="294" fill="${c}"/>${g}<g fill="${x}" font-weight="850" style="font-stretch:74%" font-size="${fs}">${L.map((l,i)=>`<text x="15" y="${16+fs*.8+i*fs*.93}">${esc(l)}</text>`).join('')}</g></svg>`}


// A capa original cobre a desenhada; se a imagem falhar, a desenhada continua lá.
export const capa = b => arte(b) + (capaOk(b.l?.capa) ? `<img src="${esc(b.l.capa)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : '');
export async function reduzirFoto(arquivo) {
  const b = await createImageBitmap(arquivo, { imageOrientation: 'from-image' }), k = Math.min(1, 520 / Math.max(b.width, b.height)), c = document.createElement('canvas');
  c.width = b.width * k; c.height = b.height * k; c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); b.close();
  return c.toDataURL('image/jpeg', .74);
}
export function semImagemQuebrada(raiz) { raiz.addEventListener('error', e => { if (e.target.tagName === 'IMG') e.target.remove(); }, true); }
const JUR = /\b(direito|juridic|processo (civil|penal|do trabalho|administrativo)|processual|codigo (civil|penal|de|tributario|eleitoral)|vade mecum|tributari|previdenciari|constitucional|constituicao|jurisprudencia|law|legislacao|stf|stj|magistratura|sentenca|execucao fiscal|mandado de seguranca)/;
const EDJ = /\b(forense|metodo|juspodivm|jus podivm|revista dos tribunais|malheiros|saraiva jur|del rey|lumen juris|verbo juridico|impetus|foco)\b/;
const LIT = /\b(fiction|ficcao|romance|novel|literatura|poesia|poetry|contos|short stories|cronicas|teatro|drama)\b/;
export function sugerirArea(l) {
  const a = chave(l.assunto), t = chave([l.titulo, l.subtitulo].join(' ')), e = chave(l.editora);
  if (JUR.test(a) || JUR.test(t) || EDJ.test(e)) return 'j';
  if (/literatura brasileira|brazilian (literature|fiction|poetry)|(ficcao|romance|contos|poesia|cronicas) brasileir/.test(a)) return 'n';
  if (/literatura (americana|inglesa|francesa|russa|alema|italiana|espanhola|portuguesa|japonesa|estrangeira|argentina|norte-americana)|(english|american|french|russian|german) (literature|fiction)/.test(a)) return 'e';
  // Ficção impressa fora do Brasil é estrangeira. Com ISBN brasileiro pode ser tradução: aí quem decide é a pessoa.
  if (LIT.test(a) && l.isbn && !/^978(85|65)/.test(l.isbn)) return 'e';
  return '';
}
