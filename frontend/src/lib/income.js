// Receitas (income) — mesmo formato do Android (budget-buddy-android):
// arquivo incomes_<ano>.json no Drive appDataFolder, campos em claro
// income_id/date/created_at/encrypted e source/value_brl criptografados
// (source_enc/value_brl_enc). Em memória: source e value_brl descriptografados.

export function incomeFileName(year) {
  return `incomes_${year}.json`;
}

// Remove os campos em claro antes de gravar no Drive.
export function stripIncomePlaintext(incomes) {
  return incomes.map(({ source, value_brl, ...rest }) => rest);
}

export function sortIncomesDesc(incomes) {
  return [...incomes].sort((a, b) =>
    b.date.localeCompare(a.date) || (b.created_at || '').localeCompare(a.created_at || ''));
}

export function filterIncomes(incomes, { year, month = 'all', searchTerm = '' } = {}) {
  return sortIncomesDesc(incomes.filter((income) => {
    if (year && !income.date.startsWith(year)) return false;
    if (month !== 'all' && !income.date.startsWith(`${year}-${month}`)) return false;
    if (searchTerm && !(income.source || '').toLowerCase().includes(searchTerm.toLowerCase())) return false;
    return true;
  }));
}

export function sumIncomes(incomes, { year, month } = {}) {
  return incomes
    .filter((income) => {
      if (month) return income.date.startsWith(month);
      if (year) return income.date.startsWith(year);
      return true;
    })
    .reduce((total, income) => total + (income.value_brl || 0), 0);
}
