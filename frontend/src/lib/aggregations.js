const MONTH_NAMES = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];

function catMap(categories) {
  return Object.fromEntries(categories.map(c => [c.category_id, c]));
}

export function computeSummary(expenses, currentMonth, currentYear, categories) {
  const map = catMap(categories);
  const monthly = expenses.filter(e => e.date.startsWith(currentMonth));
  const yearly = expenses.filter(e => e.date.startsWith(currentYear));

  const sumBrl = arr => arr.reduce((s, e) => s + (e.value_brl || 0), 0);
  const sumUsd = arr => arr.reduce((s, e) => s + (e.value_usd || 0), 0);

  const totals = {};
  for (const e of monthly) {
    const key = e.category_id || '__none__';
    totals[key] = (totals[key] || 0) + (e.value_brl || 0);
  }
  const categoriesData = Object.entries(totals).map(([id, total]) => {
    if (id === '__none__') return { category_id: null, name: 'Sem categoria', color: '#64748B', total_brl: total };
    const cat = map[id];
    return cat ? { category_id: id, name: cat.name, color: cat.color, total_brl: total } : null;
  }).filter(Boolean).sort((a, b) => b.total_brl - a.total_brl);

  return {
    monthly: { total_brl: sumBrl(monthly), total_usd: sumUsd(monthly), count: monthly.length },
    yearly:  { total_brl: sumBrl(yearly),  total_usd: sumUsd(yearly),  count: yearly.length },
    categories: categoriesData,
  };
}

export function computeMonthlyChart(expenses, year) {
  return Array.from({ length: 12 }, (_, i) => {
    const month = String(i + 1).padStart(2, '0');
    const prefix = `${year}-${month}`;
    const total = expenses
      .filter(e => e.date.startsWith(prefix))
      .reduce((s, e) => s + (e.value_brl || 0), 0);
    return { month: i + 1, month_name: MONTH_NAMES[i], total_brl: total };
  });
}

export function computeCategoryChart(expenses, year, month, categories) {
  const map = catMap(categories);
  const prefix = month ? `${year}-${String(month).padStart(2, '0')}` : year;
  const filtered = expenses.filter(e => e.date.startsWith(prefix));

  const totals = {};
  for (const e of filtered) {
    const key = e.category_id || '__none__';
    totals[key] = (totals[key] || 0) + (e.value_brl || 0);
  }
  return Object.entries(totals).map(([id, total]) => {
    if (id === '__none__') return { category_id: null, name: 'Sem categoria', color: '#64748B', total_brl: total };
    const cat = map[id];
    return cat ? { category_id: id, name: cat.name, color: cat.color, total_brl: total } : null;
  }).filter(Boolean).sort((a, b) => b.total_brl - a.total_brl);
}

export function computeGoalsProgress(expenses, goals, categories, currentMonth) {
  const map = catMap(categories);
  const monthExpenses = expenses.filter(e => e.date.startsWith(currentMonth));

  return goals.map(goal => {
    const spent = monthExpenses
      .filter(e => e.category_id === goal.category_id)
      .reduce((s, e) => s + (e.value_brl || 0), 0);
    const cat = map[goal.category_id] || { name: 'Desconhecida', color: '#64748B' };
    return {
      goal_id: goal.goal_id,
      category_id: goal.category_id,
      category_name: cat.name,
      category_color: cat.color,
      monthly_limit: goal.monthly_limit,
      spent,
      percentage: goal.monthly_limit > 0 ? Math.min((spent / goal.monthly_limit) * 100, 100) : 0,
    };
  });
}

export function computeRecurring(expenses, categories) {
  const map = catMap(categories);
  const groups = {};
  for (const e of expenses) {
    const key = (e.description || '').toLowerCase().replace(/\s+/g, ' ').trim();
    if (!key) continue;
    if (!groups[key]) groups[key] = [];
    groups[key].push(e);
  }

  const result = [];
  for (const group of Object.values(groups)) {
    if (group.length < 2) continue;
    group.sort((a, b) => a.date.localeCompare(b.date));

    const intervals = [];
    for (let i = 1; i < group.length; i++) {
      const days = Math.round((new Date(group[i].date) - new Date(group[i-1].date)) / 86400000);
      if (days > 0) intervals.push(days);
    }
    if (!intervals.length) continue;

    const avgInterval = intervals.reduce((s, v) => s + v, 0) / intervals.length;
    const frequency =
      avgInterval >= 350 && avgInterval <= 380 ? 'Anual' :
      avgInterval >= 170 && avgInterval <= 200 ? 'Semestral' :
      avgInterval >= 80  && avgInterval <= 100 ? 'Trimestral' :
      avgInterval >= 25  && avgInterval <= 35  ? 'Mensal' :
      avgInterval >= 12  && avgInterval <= 18  ? 'Quinzenal' :
      avgInterval >= 5   && avgInterval <= 9   ? 'Semanal' :
      `~${Math.round(avgInterval)} dias`;

    const avgBrl = group.reduce((s, e) => s + (e.value_brl || 0), 0) / group.length;
    const totalBrl = group.reduce((s, e) => s + (e.value_brl || 0), 0);
    const lastDate = new Date(group[group.length - 1].date);
    const nextDate = new Date(lastDate.getTime() + avgInterval * 86400000);
    const cat = map[group[0].category_id] || { name: 'Sem categoria', color: '#64748B' };

    result.push({
      description: group[0].description,
      occurrences: group.length,
      frequency,
      avg_interval_days: Math.round(avgInterval * 10) / 10,
      avg_value_brl: Math.round(avgBrl * 100) / 100,
      total_value_brl: Math.round(totalBrl * 100) / 100,
      last_date: group[group.length - 1].date,
      next_expected: nextDate.toISOString().split('T')[0],
      category_name: cat.name,
      category_color: cat.color,
    });
  }
  return result.sort((a, b) => b.occurrences - a.occurrences || b.total_value_brl - a.total_value_brl).slice(0, 20);
}
