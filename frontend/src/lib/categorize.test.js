import { normalizeDescription, buildCategoryIndex, suggestCategoryId } from './categorize';

const expense = (description, category_id, date = '2026-12-01') => ({
  description, category_id, date, created_at: `${date}T10:00:00Z`,
});

describe('normalizeDescription', () => {
  it('remove acentos, caixa, números, pontuação e sufixo societário', () => {
    expect(normalizeDescription('Abastece Aí Participações S.A.')).toBe('abastece ai participacoes');
    expect(normalizeDescription('PADARIA PÃO DOURADO LTDA')).toBe('padaria pao dourado');
    expect(normalizeDescription('Posto Shell 1234')).toBe('posto shell');
    expect(normalizeDescription('Ingresso.com')).toBe('ingresso com');
    expect(normalizeDescription('')).toBe('');
    expect(normalizeDescription(null)).toBe('');
  });
});

describe('suggestCategoryId', () => {
  it('herda a categoria de descrição idêntica', () => {
    const index = buildCategoryIndex([expense('Netflix', 'lazer')]);
    expect(suggestCategoryId('Netflix', index)).toBe('lazer');
  });

  it('casa ignorando acento e caixa', () => {
    const index = buildCategoryIndex([expense('Farmácia São Paulo', 'saude')]);
    expect(suggestCategoryId('FARMACIA SAO PAULO', index)).toBe('saude');
  });

  it('casa quando uma descrição contém a outra (sufixo s.a. e afins)', () => {
    const index = buildCategoryIndex([expense('Abastece ai', 'transporte')]);
    expect(suggestCategoryId('Abastece ai participacoes s.a.', index)).toBe('transporte');
  });

  it('casa por tokens significativos em comum', () => {
    const index = buildCategoryIndex([expense('Abastece ai participacoes', 'transporte')]);
    expect(suggestCategoryId('Abastece ai posto centro', index)).toBe('transporte');
  });

  it('um token só em comum não basta entre descrições compostas', () => {
    const index = buildCategoryIndex([expense('Mercado Livre', 'compras')]);
    expect(suggestCategoryId('Mercado Pago', index)).toBeNull();
  });

  it('em conflito vence a categoria mais frequente', () => {
    const index = buildCategoryIndex([
      expense('Uber', 'transporte', '2026-12-01'),
      expense('Uber', 'transporte', '2026-12-02'),
      expense('Uber', 'trabalho', '2026-12-20'),
    ]);
    expect(suggestCategoryId('Uber', index)).toBe('transporte');
  });

  it('em empate de frequência vence a categoria mais recente', () => {
    const index = buildCategoryIndex([
      expense('Uber', 'transporte', '2026-11-01'),
      expense('Uber', 'trabalho', '2026-12-20'),
    ]);
    expect(suggestCategoryId('Uber', index)).toBe('trabalho');
  });

  it('descrição nova sem correspondência entra sem categoria', () => {
    const index = buildCategoryIndex([expense('Netflix', 'lazer')]);
    expect(suggestCategoryId('Restaurante Sabor Novo', index)).toBeNull();
    expect(suggestCategoryId('', index)).toBeNull();
  });

  it('histórico sem categoria é ignorado', () => {
    const index = buildCategoryIndex([
      expense('Netflix', null),
      expense('Spotify', ''),
      expense('Amazon', undefined),
    ]);
    expect(suggestCategoryId('Netflix', index)).toBeNull();
    expect(suggestCategoryId('Spotify', index)).toBeNull();
  });

  it('histórico vazio não sugere nada', () => {
    expect(suggestCategoryId('Netflix', buildCategoryIndex([]))).toBeNull();
    expect(suggestCategoryId('Netflix', null)).toBeNull();
  });
});
