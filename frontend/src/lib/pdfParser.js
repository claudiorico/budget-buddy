import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';

// Keep the worker at a stable public URL. This avoids hashed asset URLs that
// can become stale when a Vercel deployment serves an older cached bundle.
pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

function stripDiacritics(str) {
  return str.normalize('NFD').replace(/[̀-ͯ]/g, '');
}

function parseBrazilianNumber(value) {
  let normalized = String(value)
    .replace(/R\$|US\$|USD|BRL/gi, '')
    .replace(/\s/g, '')
    .replace(/[()]/g, '')
    .trim();

  if (!normalized || normalized === '-') return 0;
  if (normalized.includes(',') && normalized.includes('.')) {
    normalized = normalized.replace(/\./g, '').replace(',', '.');
  } else if (normalized.includes(',')) {
    normalized = normalized.replace(',', '.');
  }

  return Number.parseFloat(normalized) || 0;
}

function parseDate(value, defaultYear) {
  const match = value.match(/^(\d{2})[\/.\-](\d{2})(?:[\/.\-](\d{2,4}))?$/);
  if (!match) return null;

  const day = Number(match[1]);
  const month = Number(match[2]);
  const yearPart = match[3];
  const year = yearPart
    ? (yearPart.length === 2 ? 2000 + Number(yearPart) : Number(yearPart))
    : defaultYear;
  const date = new Date(year, month - 1, day);

  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return date;
}

function toIsoDate(date) {
  return date.toISOString().split('T')[0];
}

function groupTextItems(items, pageWidth) {
  const midpoint = pageWidth / 2;
  const columns = [
    items.filter((item) => (item.transform?.[4] ?? 0) < midpoint),
    items.filter((item) => (item.transform?.[4] ?? 0) >= midpoint),
  ];
  const lines = [];

  for (const column of columns) {
    const sorted = column
      .filter((item) => item.str?.trim())
      .map((item) => ({
        text: item.str.trim(),
        x: item.transform?.[4] ?? 0,
        y: item.transform?.[5] ?? 0,
      }))
      .sort((a, b) => b.y - a.y || a.x - b.x);

    const columnLines = [];
    for (const item of sorted) {
      let line = columnLines.find((candidate) => Math.abs(candidate.y - item.y) < 3);
      if (!line) {
        line = { y: item.y, items: [] };
        columnLines.push(line);
      }
      line.items.push(item);
    }

    lines.push(...columnLines
      .sort((a, b) => b.y - a.y)
      .map((line) => line.items.sort((a, b) => a.x - b.x).map((item) => item.text).join(' ')));
  }

  return lines;
}

function findStatementYear(text) {
  const years = [...text.matchAll(/(?:19|20)\d{2}/g)].map((match) => Number(match[0]));
  const currentYear = new Date().getFullYear();
  return years.find((year) => year >= 2000 && year <= currentYear + 1) || currentYear;
}

function looksLikeNonExpense(line) {
  const normalized = stripDiacritics(line).toLowerCase();
  return /^(saldo|total|subtotal|valor total|limite|vencimento|pagamento|fatura|encargos|juros|anuidade|credito|creditos|estorno|resumo|disponivel)/.test(normalized);
}

function sectionForLine(line) {
  const normalized = stripDiacritics(line).toLowerCase().replace(/\s+/g, ' ').trim();
  if (normalized.includes('pagamento e demais creditos')) return 'credits';
  if (normalized === 'despesas' || normalized === 'parcelamentos') return 'expenses';
  if (normalized === 'resumo da fatura' || normalized.includes('saldo total consolidado')) return 'none';
  return null;
}

function cleanDescription(value) {
  return value
    .replace(/^3\s+/, '')
    .replace(/^[^A-Za-zÀ-ÿ0-9]+/, '')
    .replace(/\s+\d{2}\/\d{2}$/, '')
    .trim();
}

/**
 * Extracts expense-like rows from a text-based PDF statement.
 * Scanned/image-only PDFs intentionally return an actionable error instead of
 * silently importing incorrect data; OCR can be added as a separate flow.
 */
export async function parsePDFFile(file) {
  const data = new Uint8Array(await file.arrayBuffer());
  // No disableWorker: pdfjs-dist v6 ignores that option and always uses the
  // worker above. The timeout guarantees the import never hangs forever on
  // "Importando..." — it fails with a message the user can act on instead.
  const loadingTask = pdfjsLib.getDocument({ data });
  const document = await Promise.race([
    loadingTask.promise,
    new Promise((_, reject) => setTimeout(
      () => reject(new Error('A leitura do PDF demorou demais e foi interrompida. Tente de novo; se repetir, o PDF pode estar protegido por senha.')),
      45000,
    )),
  ]);
  const lines = [];

  for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
    const page = await document.getPage(pageNumber);
    const content = await page.getTextContent();
    const pageWidth = page.getViewport({ scale: 1 }).width;
    lines.push(...groupTextItems(content.items, pageWidth));
  }

  const fullText = lines.join('\n');
  if (!fullText.trim()) {
    throw new Error('Este PDF não contém texto selecionável. Use um PDF de extrato gerado pelo banco; PDFs escaneados ainda não são suportados.');
  }

  const defaultYear = findStatementYear(fullText);
  const rows = [];
  const errors = [];
  let skipped = 0;
  let section = 'none';

  lines.forEach((line, index) => {
    const detectedSection = sectionForLine(line);
    if (detectedSection) {
      section = detectedSection;
      return;
    }
    if (section !== 'expenses') return;

    const dateMatch = line.match(/\b\d{2}[\/.\-]\d{2}(?:[\/.\-]\d{2,4})?\b/);
    if (!dateMatch || looksLikeNonExpense(line)) return;

    const date = parseDate(dateMatch[0], defaultYear);
    const amountMatches = [...line.matchAll(/(?:R\$|US\$|USD|BRL)?\s*[-(]?\s*\d{1,3}(?:\.\d{3})*(?:,\d{2})\s*\)?|(?:R\$|US\$|USD|BRL)?\s*[-(]?\s*\d+(?:\.\d{2})\s*\)?/gi)];
    const amountMatch = amountMatches.at(-1);

    if (!date || !amountMatch) {
      errors.push(`Linha ${index + 1}: não foi possível identificar data e valor`);
      return;
    }

    const value = Math.abs(parseBrazilianNumber(amountMatch[0]));
    const description = cleanDescription(line
      .replace(dateMatch[0], '')
      .replace(amountMatch[0], '')
      .replace(/\s+/g, ' ')
      .replace(/[|•]+/g, ' '));

    if (!description || value === 0) {
      skipped += 1;
      return;
    }

    rows.push({ date: toIsoDate(date), description, value_usd: 0, value_brl: value });
  });

  return { rows, skipped, errors, pages: document.numPages };
}
