// Queima de Estoque (loja: produtos "... - Queima de Estoque"). Cada cor da queima entra
// como uma variacao do proprio produto, com preco, preco "de" e SKU da loja.
// Os dados vem de queimaEstoque.js (gerado do export da loja).
import { QUEIMA_ESTOQUE } from './queimaEstoque';
import { lureColorManifest } from './lureColorImages';
import { colorFiles, normalizeString } from './colorHelper';

const key = (tamanho, quantidade) => `${tamanho || ''}|${quantidade || ''}`;

export const getQueimaColors = (handle) => Object.keys(QUEIMA_ESTOQUE[handle] || {});

export const getQueimaEntry = (handle, color, tamanho, quantidade) =>
  (QUEIMA_ESTOQUE[handle] && QUEIMA_ESTOQUE[handle][color] && QUEIMA_ESTOQUE[handle][color][key(tamanho, quantidade)]) || null;

// Combinacoes [tamanho, quantidade] da cor na queima, na ordem da loja.
export const getQueimaCombos = (handle, color) =>
  Object.keys((QUEIMA_ESTOQUE[handle] && QUEIMA_ESTOQUE[handle][color]) || {}).map((k) => k.split('|'));

export const queimaPct = (entry) => (entry && entry.de > entry.price ? Math.round((1 - entry.price / entry.de) * 100) : 0);

// Maior desconto da queima no produto (selo do card), 0 se nao tem queima.
export const getQueimaMaxPct = (handle) => {
  let best = 0;
  Object.values(QUEIMA_ESTOQUE[handle] || {}).forEach((combos) =>
    Object.values(combos).forEach((e) => { best = Math.max(best, queimaPct(e)); }));
  return best;
};

// Foto da isca nessa cor so com nome exato (evita "Branco" cair na foto do "Branco Perola").
export const getQueimaColorImage = (handle, color) => {
  const map = lureColorManifest[handle];
  if (!map) return null;
  const k = (color || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
  return map[k] ? `${import.meta.env.BASE_URL}${map[k]}` : null;
};

// Bolinha da cor: amostra de public/cores/ com nome exato; senao a foto da isca nessa cor.
export const getQueimaSwatch = (handle, color) => {
  const n = normalizeString(color || '');
  const f = colorFiles.find((x) => normalizeString(x.substring(0, x.lastIndexOf('.'))) === n);
  return f ? `${import.meta.env.BASE_URL}cores/${f}` : getQueimaColorImage(handle, color);
};
