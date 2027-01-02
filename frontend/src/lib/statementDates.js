// Datas de fatura de cartão: as compras vêm como dd/mm, sem ano. O ano
// NÃO pode ser "o primeiro ano que aparece no PDF" — numa fatura de
// dezembro com vencimento em janeiro do ano seguinte, isso datava todas
// as compras no ano do vencimento (compras de out/nov/dez/2026 viraram
// out/nov/dez/2027 e caíram no arquivo do ano errado).
//
// Regra: a referência é o vencimento da fatura (ou hoje, se não achar);
// uma compra dd/mm é a ocorrência mais recente dessa data até a
// referência. Compra de dezembro numa fatura que vence em janeiro é do
// ano anterior; compra de novembro numa fatura que vence em dezembro é
// do mesmo ano.

function toIso(year, month, day) {
  const mm = String(month).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

function isValidDate(year, month, day) {
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

function normalizeYear(yearPart) {
  const year = Number(yearPart);
  return yearPart.length === 2 ? 2000 + year : year;
}

// Data de referência da fatura: o vencimento, quando o texto o traz com
// ano; senão a maior data completa plausível do texto; senão hoje.
export function findStatementReferenceDate(text, today = new Date()) {
  const due = text.match(/vencimento[^\d]{0,30}(\d{2})[/.\-](\d{2})[/.\-](\d{2,4})/i);
  if (due) {
    const [day, month, year] = [Number(due[1]), Number(due[2]), normalizeYear(due[3])];
    if (isValidDate(year, month, day)) return { year, month, day };
  }

  const fullDates = [...text.matchAll(/\b(\d{2})[/.\-](\d{2})[/.\-](\d{4})\b/g)]
    .map((m) => ({ day: Number(m[1]), month: Number(m[2]), year: Number(m[3]) }))
    .filter((d) => isValidDate(d.year, d.month, d.day) && d.year >= 2000 && d.year <= today.getFullYear() + 1)
    .sort((a, b) => toIso(a.year, a.month, a.day).localeCompare(toIso(b.year, b.month, b.day)));

  if (fullDates.length > 0) return fullDates[fullDates.length - 1];

  return { year: today.getFullYear(), month: today.getMonth() + 1, day: today.getDate() };
}

// dd/mm ou dd/mm/aaaa -> 'aaaa-mm-dd' (null se inválida). Sem ano, usa a
// ocorrência mais recente até a data de referência da fatura.
export function resolveStatementDate(value, reference) {
  const match = String(value).match(/^(\d{2})[/.\-](\d{2})(?:[/.\-](\d{2,4}))?$/);
  if (!match) return null;

  const day = Number(match[1]);
  const month = Number(match[2]);
  let year = match[3] ? normalizeYear(match[3]) : reference.year;

  if (!match[3] && (month > reference.month || (month === reference.month && day > reference.day))) {
    year -= 1;
  }

  return isValidDate(year, month, day) ? toIso(year, month, day) : null;
}
