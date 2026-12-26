// Categorização automática no import de PDF, aprendendo do histórico.
//
// Ao importar uma fatura, cada linha herda a categoria de um gasto já
// existente com descrição parecida (ex.: "Abastece ai participacoes s.a."
// herda Transporte de um "Abastece ai" já categorizado). Descrição nova,
// sem correspondência, entra sem categoria (null): o usuário classifica uma
// vez e a próxima fatura já vem certa.
//
// Funções puras, sem acesso a Drive/criptografia: recebem os gastos já
// carregados em memória e devolvem o category_id sugerido (ou null).

// Sufixos societários e ruído que não distinguem o estabelecimento.
const CORPORATE_SUFFIXES = new Set([
  'sa', 's', 'a', 'ltda', 'eireli', 'me', 'epp', 'mei', 'cia',
]);

// Palavras genéricas demais para servirem de evidência sozinhas no
// casamento por tokens (continuam valendo no casamento exato/contém).
const GENERIC_TOKENS = new Set([
  'de', 'da', 'do', 'das', 'dos', 'e', 'em', 'para', 'com', 'no', 'na',
  'participacoes', 'comercio', 'servicos', 'industria', 'distribuidora',
  'empresa', 'grupo', 'loja', 'lojas', 'brasil', 'pagamento', 'pagamentos',
  'compra', 'compras', 'credito', 'aprovada', 'aprovado',
]);

export function normalizeDescription(description) {
  return String(description || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // remove acentos
    .toLowerCase()
    .replace(/[0-9]+/g, ' ') // números (filial, parcela, terminal) não distinguem
    .replace(/[^a-z]+/g, ' ') // pontuação vira espaço ("s.a." -> "s a", "ingresso.com" -> "ingresso com")
    .split(/\s+/)
    .filter((token) => token && !CORPORATE_SUFFIXES.has(token))
    .join(' ')
    .trim();
}

function significantTokens(normalized) {
  return new Set(
    normalized.split(' ').filter((token) => token.length >= 2 && !GENERIC_TOKENS.has(token)),
  );
}

// Momento mais recente do gasto, para desempatar categorias em conflito.
function recencyOf(expense) {
  return String(expense.created_at || expense.date || '');
}

// Melhor categoria de um grupo: mais frequente; empate -> a mais recente.
function bestCategory(byCategory) {
  let best = null;
  for (const [categoryId, stats] of byCategory) {
    if (
      !best
      || stats.count > best.stats.count
      || (stats.count === best.stats.count && stats.latest > best.stats.latest)
    ) {
      best = { categoryId, stats };
    }
  }
  return best ? best.categoryId : null;
}

/**
 * Índice do histórico: só gastos que já têm categoria ensinam alguma coisa.
 * Agrupa por descrição normalizada guardando, por categoria, quantas vezes
 * ela foi usada e quando foi a última vez.
 */
export function buildCategoryIndex(expenses) {
  const byDescription = new Map();
  for (const expense of expenses || []) {
    if (!expense || !expense.category_id) continue;
    const normalized = normalizeDescription(expense.description);
    if (!normalized) continue;
    let entry = byDescription.get(normalized);
    if (!entry) {
      entry = {
        normalized,
        tokens: significantTokens(normalized),
        byCategory: new Map(),
        total: 0,
        latest: '',
      };
      byDescription.set(normalized, entry);
    }
    const latest = recencyOf(expense);
    const stats = entry.byCategory.get(expense.category_id) || { count: 0, latest: '' };
    stats.count += 1;
    if (latest > stats.latest) stats.latest = latest;
    entry.byCategory.set(expense.category_id, stats);
    entry.total += 1;
    if (latest > entry.latest) entry.latest = latest;
  }
  return { byDescription, entries: [...byDescription.values()] };
}

// Entre candidatos de uma camada: maior especificidade primeiro; empate ->
// descrição mais usada no histórico; depois a mais recente.
function pickCandidate(candidates) {
  candidates.sort((x, y) => (
    y.score - x.score
    || y.entry.total - x.entry.total
    || (y.entry.latest > x.entry.latest ? 1 : y.entry.latest < x.entry.latest ? -1 : 0)
  ));
  return candidates.length ? bestCategory(candidates[0].entry.byCategory) : null;
}

/**
 * Sugere o category_id para uma descrição importada, ou null se o histórico
 * não tiver nada parecido. Casamento em camadas, da mais forte para a mais
 * fraca: 1) descrição normalizada idêntica; 2) uma contém a outra;
 * 3) tokens significativos em comum.
 */
export function suggestCategoryId(description, index) {
  if (!index) return null;
  const normalized = normalizeDescription(description);
  if (!normalized) return null;

  // 1) Idêntica após normalizar (acento, caixa, sufixo s.a. etc. já fora).
  const exact = index.byDescription.get(normalized);
  if (exact) return bestCategory(exact.byCategory);

  // 2) Uma contém a outra, com comprimento mínimo para não casar por
  //    acidente com descrições curtinhas ("bar", "pix"...).
  const MIN_CONTAINS_LENGTH = 6;
  if (normalized.length >= MIN_CONTAINS_LENGTH) {
    const candidates = [];
    for (const entry of index.entries) {
      if (entry.normalized.length < MIN_CONTAINS_LENGTH) continue;
      if (normalized.includes(entry.normalized) || entry.normalized.includes(normalized)) {
        const shorter = Math.min(normalized.length, entry.normalized.length);
        const longer = Math.max(normalized.length, entry.normalized.length);
        candidates.push({ entry, score: shorter / longer });
      }
    }
    const fromContains = pickCandidate(candidates);
    if (fromContains) return fromContains;
  }

  // 3) Tokens significativos em comum: pelo menos dois, ou todos os tokens
  //    do lado menor (ex.: "shell" dentro de "posto shell"). Um token só em
  //    comum entre descrições de dois ou mais tokens não basta — "mercado
  //    pago" não é "mercado livre".
  const tokens = significantTokens(normalized);
  if (tokens.size === 0) return null;
  const candidates = [];
  for (const entry of index.entries) {
    if (entry.tokens.size === 0) continue;
    let shared = 0;
    for (const token of tokens) if (entry.tokens.has(token)) shared += 1;
    if (shared === 0) continue;
    const smaller = Math.min(tokens.size, entry.tokens.size);
    if (shared < 2 && shared < smaller) continue;
    candidates.push({ entry, score: shared / smaller + shared / 100 });
  }
  return pickCandidate(candidates);
}
