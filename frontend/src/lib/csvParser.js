export function splitCSVLine(line, delimiter) {
  const result = [];
  let current = '';
  let inQuotes = false;
  for (const char of line) {
    if (char === '"') { inQuotes = !inQuotes; continue; }
    if (char === delimiter && !inQuotes) { result.push(current); current = ''; continue; }
    current += char;
  }
  result.push(current);
  return result;
}

export function stripDiacritics(str) {
  return str.normalize('NFD').replace(/[̀-ͯ]/g, '');
}

export function parseBrazilianNumber(val) {
  val = String(val).trim().replace('R$', '').replace('$', '').trim();
  if (!val || val === '-') return 0;
  const negative = val.startsWith('-');
  val = val.replace(/^-/, '');
  if (val.includes(',') && val.includes('.')) {
    val = val.replace(/\./g, '').replace(',', '.');
  } else if (val.includes(',')) {
    val = val.replace(',', '.');
  }
  const num = parseFloat(val) || 0;
  return negative ? -num : num;
}

export function parseDate(str) {
  str = str.trim();
  const formats = [
    { re: /^(\d{2})\/(\d{2})\/(\d{4})$/, y: 2, m: 1, d: 0 },  // DD/MM/YYYY
    { re: /^(\d{4})-(\d{2})-(\d{2})$/,   y: 0, m: 1, d: 2 },  // YYYY-MM-DD
    { re: /^(\d{2})-(\d{2})-(\d{4})$/,   y: 2, m: 1, d: 0 },  // DD-MM-YYYY
  ];
  for (const { re, y, m, d } of formats) {
    const parts = str.match(re);
    if (parts) {
      const date = new Date(parseInt(parts[y + 1]), parseInt(parts[m + 1]) - 1, parseInt(parts[d + 1]));
      if (!isNaN(date.getTime())) return date;
    }
  }
  return null;
}

/**
 * Reads and parses a CSV file into structured expense rows.
 * @param {File} file
 * @returns {Promise<{rows: Array<{date, description, value_usd, value_brl}>, skipped: number, errors: string[]}>}
 */
export async function parseCSVFile(file) {
  const arrayBuf = await file.arrayBuffer();
  const bytes = new Uint8Array(arrayBuf);

  let decoded;
  try {
    decoded = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    decoded = new TextDecoder('latin1').decode(bytes);
  }

  const lines = decoded.split('\n');
  const firstLine = lines[0] || '';
  const delimiter = firstLine.includes(';') ? ';' : ',';

  const rawHeaders = splitCSVLine(firstLine, delimiter).map(h =>
    stripDiacritics(h.trim().toLowerCase()).replace(/\s+/g, '')
  );

  const colIndex = (...names) => {
    for (const name of names) {
      const idx = rawHeaders.findIndex(h => h === stripDiacritics(name.toLowerCase()).replace(/\s+/g, ''));
      if (idx >= 0) return idx;
    }
    return -1;
  };

  const dateIdx = colIndex('data', 'date', 'DATE');
  const descIdx = colIndex('descricao', 'descrição', 'description', 'DESCRICAO');
  const usdIdx  = colIndex('valordolar', 'valor dolar', 'valor_dolar', 'value_usd', 'USD', 'ValorDolar');
  const brlIdx  = colIndex('valorreal',  'valor real',  'valor_real',  'value_brl', 'BRL', 'ValorReal');

  const rows = [], errors = [];
  let skipped = 0;

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    const cols = splitCSVLine(line, delimiter);

    const date = dateIdx >= 0 ? (cols[dateIdx] || '').trim() : '';
    const description = descIdx >= 0 ? (cols[descIdx] || '').trim() : '';
    const valueUsdRaw = usdIdx >= 0 ? (cols[usdIdx] || '0') : '0';
    const valueBrlRaw = brlIdx >= 0 ? (cols[brlIdx] || '0') : '0';

    if (!date || !description) {
      errors.push(`Linha ${i + 1}: data ou descrição ausente`);
      continue;
    }

    const descLower = description.toLowerCase().trim();
    if (['subtotal', 'total', 'saldo'].includes(descLower)) { skipped++; continue; }

    const value_usd = parseBrazilianNumber(valueUsdRaw);
    const value_brl = parseBrazilianNumber(valueBrlRaw);

    if (value_brl < 0 || (value_brl === 0 && value_usd === 0)) { skipped++; continue; }

    const parsedDate = parseDate(date);
    if (!parsedDate) { errors.push(`Linha ${i + 1}: data inválida "${date}"`); continue; }
    if (parsedDate.getFullYear() < 2020) { skipped++; continue; }

    rows.push({
      date: parsedDate.toISOString().split('T')[0],
      description,
      value_usd,
      value_brl,
    });
  }

  return { rows, skipped, errors };
}
