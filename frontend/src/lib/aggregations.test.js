import { computeSummary, computeMonthlyChart, computeCategoryChart } from './aggregations';

const categories = [{ category_id: 'cat-lazer', name: 'Lazer', color: '#A855F7' }];
const expenses = [
  { date: '2026-11-15', description: 'Loja A', value_brl: 100, value_usd: 0, category_id: null },
  { date: '2026-12-20', description: 'Loja B', value_brl: 200, value_usd: 0, category_id: 'cat-lazer' },
  { date: '2027-01-05', description: 'Loja C', value_brl: 50, value_usd: 0, category_id: null },
];

describe('agregações respeitam o ano selecionado', () => {
  it('computeSummary: anual só soma o ano pedido, mensal só o mês pedido', () => {
    const summary = computeSummary(expenses, '2027-01', '2027', categories);
    expect(summary.yearly).toEqual({ total_brl: 50, total_usd: 0, count: 1 });
    expect(summary.monthly).toEqual({ total_brl: 50, total_usd: 0, count: 1 });

    const summary2026 = computeSummary(expenses, '2027-01', '2026', categories);
    expect(summary2026.yearly).toEqual({ total_brl: 300, total_usd: 0, count: 2 });
    // monthly segue o mês pedido (o Dashboard passa o mês no ano selecionado)
    expect(summary2026.monthly.count).toBe(1);
  });

  it('computeMonthlyChart: barras só do ano pedido', () => {
    const chart2027 = computeMonthlyChart(expenses, '2027');
    expect(chart2027[0].total_brl).toBe(50); // Jan
    expect(chart2027[10].total_brl).toBe(0); // Nov/2026 não entra
    expect(chart2027[11].total_brl).toBe(0); // Dez/2026 não entra

    const chart2026 = computeMonthlyChart(expenses, '2026');
    expect(chart2026[10].total_brl).toBe(100);
    expect(chart2026[11].total_brl).toBe(200);
  });

  it('computeCategoryChart: só o ano pedido', () => {
    expect(computeCategoryChart(expenses, '2027', null, categories))
      .toEqual([{ category_id: null, name: 'Sem categoria', color: '#64748B', total_brl: 50 }]);
  });
});
