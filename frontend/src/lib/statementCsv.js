// Import de extrato de conta corrente em CSV (layout Santander):
//
//   Extrato de conta corrente
//   Cliente;<nome do titular>
//   Agência;...  Conta;...  Período do extrato;...
//   Lançamentos:
//   Data;Descrição;Detalhe;Valor;Saldo
//   28/12/2026;Pix enviado;<destinatário>;-R$ 1.000,00;R$ 22.522,63
//   22/12/2026;Pix recebido;<remetente>;R$ 621,00;R$ 23.690,33
//
// Regras (combinadas com o usuário):
// - Valor > 0 -> Receita; valor < 0 -> Gasto.
// - Pagamento de fatura do cartão é EXCLUÍDO: os gastos do cartão já entram
//   pelo import da fatura em PDF, então contar o pagamento duplicaria tudo.
// - Transferência para o próprio titular (Pix enviado/recebido cujo detalhe
//   casa com o nome do cabeçalho "Cliente;") é ignorada: é dinheiro mudando
//   de conta, não receita nem gasto. Atenção: o cabeçalho traz só o primeiro
//   nome, então um Pix para outra pessoa com o mesmo primeiro nome também
//   seria ignorado — por isso o resumo do import conta esses ignorados à
//   parte, para conferência.
// - TED enviada sem detalhe identificável (só código de conta) ENTRA como
//   gasto sem categoria: pode ser um pagamento real, e ignorar perderia o
//   lançamento silenciosamente. Se for transferência para investimento, o
//   usuário exclui/categoriza na tela de Gastos.
// - Dedup por data+valor+descrição normalizada contra o que já existe e
//   dentro do próprio arquivo: reimportar o mesmo extrato importa 0 novos.
//
// Funções puras (sem Drive/criptografia), testáveis isoladamente.

import { splitCSVLine, stripDiacritics, parseBrazilianNumber } from './csvParser';
import { normalizeDescription } from './categorize';

function normalizeText(str) {
  return stripDiacritics(String(str || '')).toLowerCase().trim();
}

// "28/12/2026" -> "2026-12-28" (sem passar por Date, para não depender de fuso)
function parseStatementDate(str) {
  const m = String(str || '').trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return null;
  const [, dd, mm, yyyy] = m;
  const day = parseInt(dd, 10);
  const month = parseInt(mm, 10);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Lê o texto do CSV e devolve os lançamentos crus + o nome do titular.
 * Lança Error se o arquivo não tiver o cabeçalho de lançamentos esperado.
 */
export function parseStatementText(text) {
  const lines = String(text || '').replace(/^﻿/, '').split(/\r?\n/);

  let holderName = '';
  let headerIdx = -1;
  let cols = null;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i].trim();
    if (!line) continue;
    const parts = splitCSVLine(line, ';').map((p) => p.trim());
    const first = normalizeText(parts[0]);

    if (first === 'cliente' && parts[1]) holderName = parts[1];

    if (first === 'data') {
      const normalized = parts.map((p) => normalizeText(p));
      const idx = {
        date: normalized.indexOf('data'),
        description: normalized.indexOf('descricao'),
        detail: normalized.indexOf('detalhe'),
        value: normalized.indexOf('valor'),
      };
      if (idx.description >= 0 && idx.value >= 0) {
        headerIdx = i;
        cols = idx;
        break;
      }
    }
  }

  if (headerIdx < 0) {
    throw new Error('Arquivo CSV não reconhecido: não achei o cabeçalho "Data;Descrição;Detalhe;Valor;Saldo" do extrato Santander.');
  }

  const entries = [];
  const errors = [];
  for (let i = headerIdx + 1; i < lines.length; i += 1) {
    const line = lines[i].trim();
    if (!line) continue;
    const parts = splitCSVLine(line, ';').map((p) => p.trim());

    const date = parseStatementDate(parts[cols.date]);
    const description = parts[cols.description] || '';
    const detail = cols.detail >= 0 ? (parts[cols.detail] || '') : '';
    const rawValue = parts[cols.value] || '';

    if (!date || !description || !rawValue) {
      errors.push(`Linha ${i + 1}: lançamento incompleto`);
      continue;
    }
    entries.push({ date, description, detail, value: parseBrazilianNumber(rawValue) });
  }

  return { holderName, entries, errors };
}

// Pagamento de fatura de cartão: "Debito aut. fat.cartao master card",
// "Pagamento fatura cartao" etc. Normalizado, "fat.cartao" vira "fat cartao".
export function isCardBillPayment(description) {
  const normalized = normalizeDescription(description);
  return /\bfat(ura)?\b.*\bcartao\b/.test(normalized)
    || /\bcartao\b.*\bfat(ura)?\b/.test(normalized);
}

// O detalhe casa com o titular? Todos os tokens do nome do cabeçalho
// presentes no detalhe (o cabeçalho pode trazer só o primeiro nome e o
// detalhe, o nome completo — ou o contrário).
export function isOwnTransfer(detail, holderName) {
  const holderTokens = normalizeDescription(holderName).split(' ').filter(Boolean);
  if (holderTokens.length === 0) return false;
  const detailTokens = new Set(normalizeDescription(detail).split(' ').filter(Boolean));
  if (detailTokens.size === 0) return false;
  return holderTokens.every((token) => detailTokens.has(token));
}

// "Pix enviado" + "Fulano" -> "Pix enviado - Fulano" (legível, estável para
// dedup e com o nome preservado para a categorização por histórico).
export function entryLabel(entry) {
  return entry.detail ? `${entry.description} - ${entry.detail}` : entry.description;
}

/**
 * Classifica os lançamentos em receitas, gastos e ignorados contados.
 * Gastos saem sem categoria (category_id null); quem importa aplica a
 * categorização por histórico antes de gravar.
 */
export function classifyStatementEntries(entries, holderName) {
  const incomes = [];
  const expenses = [];
  const ignored = { cardBill: 0, ownTransfer: 0, zeroValue: 0 };

  for (const entry of entries) {
    if (entry.value === 0) { ignored.zeroValue += 1; continue; }
    if (entry.value < 0 && isCardBillPayment(entry.description)) {
      ignored.cardBill += 1;
      continue;
    }
    if (isOwnTransfer(entry.detail, holderName)) {
      ignored.ownTransfer += 1;
      continue;
    }
    if (entry.value > 0) {
      incomes.push({ date: entry.date, source: entryLabel(entry), value_brl: entry.value });
    } else {
      expenses.push({
        date: entry.date,
        description: entryLabel(entry),
        value_usd: 0,
        value_brl: Math.abs(entry.value),
        category_id: null,
      });
    }
  }

  return { incomes, expenses, ignored };
}

function dedupKey(date, label, valueBrl) {
  return `${date}|${normalizeDescription(label)}|${Number(valueBrl || 0).toFixed(2)}`;
}

/**
 * Remove duplicados contra os registros já existentes (gastos e receitas
 * carregados) e dentro do próprio lote. Devolve só os novos + a contagem
 * de duplicados pulados.
 */
export function planStatementImport(classified, existingExpenses, existingIncomes) {
  const seenExpenses = new Set(
    (existingExpenses || []).map((e) => dedupKey(e.date, e.description, e.value_brl)),
  );
  const seenIncomes = new Set(
    (existingIncomes || []).map((i) => dedupKey(i.date, i.source, i.value_brl)),
  );

  let duplicates = 0;
  const newExpenses = [];
  for (const expense of classified.expenses) {
    const key = dedupKey(expense.date, expense.description, expense.value_brl);
    if (seenExpenses.has(key)) { duplicates += 1; continue; }
    seenExpenses.add(key);
    newExpenses.push(expense);
  }
  const newIncomes = [];
  for (const income of classified.incomes) {
    const key = dedupKey(income.date, income.source, income.value_brl);
    if (seenIncomes.has(key)) { duplicates += 1; continue; }
    seenIncomes.add(key);
    newIncomes.push(income);
  }

  return { newExpenses, newIncomes, duplicates };
}

/**
 * Lê um File CSV de extrato e devolve a classificação pronta para importar:
 * { holderName, incomes, expenses, ignored, errors }.
 */
export async function parseStatementCSVFile(file) {
  const arrayBuf = await file.arrayBuffer();
  const bytes = new Uint8Array(arrayBuf);
  let text;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    text = new TextDecoder('latin1').decode(bytes);
  }
  const { holderName, entries, errors } = parseStatementText(text);
  if (entries.length === 0) {
    throw new Error('Nenhum lançamento encontrado no extrato.');
  }
  const { incomes, expenses, ignored } = classifyStatementEntries(entries, holderName);
  return { holderName, incomes, expenses, ignored, errors };
}
