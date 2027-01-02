import { findStatementReferenceDate, resolveStatementDate } from './statementDates';

describe('findStatementReferenceDate', () => {
  it('usa o vencimento da fatura como referência', () => {
    const text = 'Resumo da fatura Vencimento 01/01/2027 Total R$ 9.430,58';
    expect(findStatementReferenceDate(text, new Date(2027, 0, 1)))
      .toEqual({ year: 2027, month: 1, day: 1 });
  });

  it('sem vencimento, usa a maior data completa plausível do texto', () => {
    const text = 'Período 28/10/2026 a 27/11/2026 emissão 28/11/2026';
    expect(findStatementReferenceDate(text, new Date(2026, 11, 26)))
      .toEqual({ year: 2026, month: 11, day: 28 });
  });

  it('sem nenhuma data completa, usa hoje', () => {
    expect(findStatementReferenceDate('Despesas 10/11 LOJA 100,00', new Date(2027, 0, 1)))
      .toEqual({ year: 2027, month: 1, day: 1 });
  });
});

describe('resolveStatementDate', () => {
  // Caso real de 01/01/2027: fatura de dezembro, vencimento em janeiro.
  const janeiro2027 = { year: 2027, month: 1, day: 1 };

  it('compra de dezembro em fatura que vence em janeiro é do ano anterior', () => {
    expect(resolveStatementDate('15/12', janeiro2027)).toBe('2026-12-15');
    expect(resolveStatementDate('02/11', janeiro2027)).toBe('2026-11-02');
    expect(resolveStatementDate('20/04', janeiro2027)).toBe('2026-04-20');
  });

  it('compra de novembro em fatura que vence em dezembro é do mesmo ano', () => {
    const dezembro2026 = { year: 2026, month: 12, day: 1 };
    expect(resolveStatementDate('15/11', dezembro2026)).toBe('2026-11-15');
    expect(resolveStatementDate('28/10', dezembro2026)).toBe('2026-10-28');
  });

  it('data com ano explícito é mantida', () => {
    expect(resolveStatementDate('15/12/2026', janeiro2027)).toBe('2026-12-15');
    expect(resolveStatementDate('15/12/26', janeiro2027)).toBe('2026-12-15');
  });

  it('data inválida retorna null', () => {
    expect(resolveStatementDate('31/02', janeiro2027)).toBeNull();
    expect(resolveStatementDate('abc', janeiro2027)).toBeNull();
  });
});
