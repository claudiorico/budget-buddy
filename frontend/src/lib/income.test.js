import { incomeFileName, stripIncomePlaintext, filterIncomes, sumIncomes } from './income';

const incomes = [
  { income_id: '1', date: '2026-12-05', source: 'Salário', value_brl: 5000, source_enc: 'x', value_brl_enc: 'y', encrypted: true, created_at: '2026-12-05T10:00:00Z' },
  { income_id: '2', date: '2026-12-20', source: 'Transferência recebida', value_brl: 900, source_enc: 'x', value_brl_enc: 'y', encrypted: true, created_at: '2026-12-20T10:00:00Z' },
  { income_id: '3', date: '2026-11-05', source: 'Salário', value_brl: 5000, source_enc: 'x', value_brl_enc: 'y', encrypted: true, created_at: '2026-11-05T10:00:00Z' },
  { income_id: '4', date: '2025-12-05', source: 'Bônus', value_brl: 1200, source_enc: 'x', value_brl_enc: 'y', encrypted: true, created_at: '2025-12-05T10:00:00Z' },
];

describe('incomeFileName', () => {
  it('usa o mesmo nome de arquivo do Android', () => {
    expect(incomeFileName('2026')).toBe('incomes_2026.json');
  });
});

describe('stripIncomePlaintext', () => {
  it('remove source/value_brl em claro e mantém os campos criptografados', () => {
    const [safe] = stripIncomePlaintext(incomes);
    expect(safe).toEqual({
      income_id: '1', date: '2026-12-05', source_enc: 'x', value_brl_enc: 'y',
      encrypted: true, created_at: '2026-12-05T10:00:00Z',
    });
  });
});

describe('filterIncomes', () => {
  it('filtra por ano e ordena da mais recente para a mais antiga', () => {
    expect(filterIncomes(incomes, { year: '2026' }).map((i) => i.income_id)).toEqual(['2', '1', '3']);
  });

  it('filtra por mês e busca na origem', () => {
    expect(filterIncomes(incomes, { year: '2026', month: '12' }).map((i) => i.income_id)).toEqual(['2', '1']);
    expect(filterIncomes(incomes, { year: '2026', searchTerm: 'salário' }).map((i) => i.income_id)).toEqual(['1', '3']);
  });
});

describe('sumIncomes', () => {
  it('soma por ano e por mês sem misturar com gastos', () => {
    expect(sumIncomes(incomes, { year: '2026' })).toBe(10900);
    expect(sumIncomes(incomes, { month: '2026-12' })).toBe(5900);
    expect(sumIncomes([], { year: '2026' })).toBe(0);
  });
});
