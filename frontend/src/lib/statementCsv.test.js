import {
  parseStatementText,
  classifyStatementEntries,
  planStatementImport,
  isCardBillPayment,
  isOwnTransfer,
} from './statementCsv';

// Layout Santander com dados 100% sintéticos (nenhum dado real).
const SAMPLE = [
  'Extrato de conta corrente',
  'Cliente;Maria',
  'Agência;0001',
  'Conta;01.000000.0',
  'Período do extrato;01/12/2026 a 31/12/2026',
  '',
  'Lançamentos:',
  'Data;Descrição;Detalhe;Valor;Saldo',
  '28/12/2026;Pix enviado;Padaria Central;-R$ 45,90;R$ 1.000,00',
  '27/12/2026;Pix recebido;Empresa Exemplo Ltda;R$ 5.000,00;R$ 1.045,90',
  '20/12/2026;Pix enviado;Maria Clara Souza;-R$ 800,00;R$ 4.045,90',
  '15/12/2026;Pix recebido;Maria Clara Souza;R$ 300,00;R$ 4.845,90',
  '10/12/2026;Debito aut. fat.cartao master card;Final 1234;-R$ 1.234,56;R$ 4.545,90',
  '09/12/2026;Ted enviada canais;341-0001-000000000000;-R$ 500,00;R$ 5.780,46',
  '08/12/2026;Compra cartao deb mc;08/12 Mercado Bom;-R$ 210,35;R$ 6.280,46',
  '05/12/2026;Remuneracao aplicacao automatica;;R$ 0,12;R$ 6.490,81',
  '04/12/2026;Pix enviado;Joao Pedro;-R$ 100,00;R$ 6.490,69',
  '04/12/2026;Pix enviado;Joao Pedro;-R$ 100,00;R$ 6.590,69',
  '',
].join('\n');

describe('parseStatementText', () => {
  it('lê titular, lançamentos, datas e valores com sinal', () => {
    const { holderName, entries, errors } = parseStatementText(SAMPLE);
    expect(holderName).toBe('Maria');
    expect(errors).toEqual([]);
    expect(entries).toHaveLength(10);
    expect(entries[0]).toEqual({
      date: '2026-12-28', description: 'Pix enviado', detail: 'Padaria Central', value: -45.9,
    });
    expect(entries[1].value).toBe(5000);
    expect(entries[4].value).toBe(-1234.56);
  });

  it('aceita BOM e CRLF', () => {
    const { entries } = parseStatementText(`﻿${SAMPLE.replace(/\n/g, '\r\n')}`);
    expect(entries).toHaveLength(10);
  });

  it('arquivo inválido lança erro claro', () => {
    expect(() => parseStatementText('foo;bar\n1;2')).toThrow(/não reconhecido/);
    expect(() => parseStatementText('')).toThrow(/não reconhecido/);
  });

  it('linha incompleta vira erro contado, não trava', () => {
    const text = `${SAMPLE}03/12/2026;Pix enviado;;\n`;
    const { entries, errors } = parseStatementText(text);
    expect(entries).toHaveLength(10);
    expect(errors).toHaveLength(1);
  });
});

describe('classifyStatementEntries', () => {
  const { holderName, entries } = parseStatementText(SAMPLE);
  const { incomes, expenses, ignored } = classifyStatementEntries(entries, holderName);

  it('entradas viram receitas com descrição combinada', () => {
    expect(incomes).toEqual([
      { date: '2026-12-27', source: 'Pix recebido - Empresa Exemplo Ltda', value_brl: 5000 },
      { date: '2026-12-05', source: 'Remuneracao aplicacao automatica', value_brl: 0.12 },
    ]);
  });

  it('saídas viram gastos positivos, sem categoria, value_usd 0', () => {
    expect(expenses.map((e) => [e.date, e.description, e.value_brl])).toEqual([
      ['2026-12-28', 'Pix enviado - Padaria Central', 45.9],
      ['2026-12-09', 'Ted enviada canais - 341-0001-000000000000', 500],
      ['2026-12-08', 'Compra cartao deb mc - 08/12 Mercado Bom', 210.35],
      ['2026-12-04', 'Pix enviado - Joao Pedro', 100],
      ['2026-12-04', 'Pix enviado - Joao Pedro', 100],
    ]);
    expect(expenses.every((e) => e.category_id === null && e.value_usd === 0)).toBe(true);
  });

  it('fatura do cartão e transferência própria são ignoradas e contadas', () => {
    expect(ignored).toEqual({ cardBill: 1, ownTransfer: 2, zeroValue: 0 });
  });

  it('valor zero é ignorado e contado', () => {
    const result = classifyStatementEntries(
      [{ date: '2026-12-01', description: 'Ajuste', detail: '', value: 0 }], 'Maria',
    );
    expect(result.ignored.zeroValue).toBe(1);
    expect(result.incomes).toHaveLength(0);
    expect(result.expenses).toHaveLength(0);
  });
});

describe('isCardBillPayment / isOwnTransfer', () => {
  it('reconhece variantes de pagamento de fatura', () => {
    expect(isCardBillPayment('Debito aut. fat.cartao master card')).toBe(true);
    expect(isCardBillPayment('Pagamento fatura cartão')).toBe(true);
    expect(isCardBillPayment('Compra cartao deb mc')).toBe(false);
    expect(isCardBillPayment('Pix enviado')).toBe(false);
  });

  it('casa titular só com primeiro nome contra nome completo', () => {
    expect(isOwnTransfer('Maria Clara Souza', 'Maria')).toBe(true);
    expect(isOwnTransfer('Joao Pedro', 'Maria')).toBe(false);
    expect(isOwnTransfer('', 'Maria')).toBe(false);
    expect(isOwnTransfer('Maria Clara Souza', '')).toBe(false);
  });
});

describe('planStatementImport (dedup)', () => {
  const { holderName, entries } = parseStatementText(SAMPLE);
  const classified = classifyStatementEntries(entries, holderName);

  it('duplicado dentro do arquivo importa uma vez só', () => {
    const plan = planStatementImport(classified, [], []);
    expect(plan.newExpenses).toHaveLength(4); // 5 gastos, 1 repetido
    expect(plan.newIncomes).toHaveLength(2);
    expect(plan.duplicates).toBe(1);
  });

  it('reimportar o mesmo arquivo importa 0 novos', () => {
    const first = planStatementImport(classified, [], []);
    const second = planStatementImport(classified, first.newExpenses, first.newIncomes);
    expect(second.newExpenses).toHaveLength(0);
    expect(second.newIncomes).toHaveLength(0);
    expect(second.duplicates).toBe(7);
  });

  it('dedup ignora acento/caixa na descrição', () => {
    const existing = [{ date: '2026-12-28', description: 'PIX ENVIADO - PADARIA CENTRAL', value_brl: 45.9 }];
    const plan = planStatementImport(classified, existing, []);
    expect(plan.newExpenses.some((e) => e.description.includes('Padaria'))).toBe(false);
  });
});
