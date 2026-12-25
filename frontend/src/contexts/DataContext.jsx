import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useAuth } from './AuthContext';
import { useVault } from './VaultContext';
import { decryptExpenses, encryptExpenseFields, decryptIncomes, encryptIncomeFields } from '../lib/crypto';
import { incomeFileName, stripIncomePlaintext } from '../lib/income';
import * as drive from '../lib/drive';

const DEFAULT_CATEGORIES = [
  { category_id: 'cat-alimentacao', name: 'Alimentação',  color: '#F97316', icon: '🍽️' },
  { category_id: 'cat-transporte',  name: 'Transporte',   color: '#3B82F6', icon: '🚗' },
  { category_id: 'cat-saude',       name: 'Saúde',        color: '#22C55E', icon: '💊' },
  { category_id: 'cat-lazer',       name: 'Lazer',        color: '#A855F7', icon: '🎬' },
  { category_id: 'cat-moradia',     name: 'Moradia',      color: '#EF4444', icon: '🏠' },
  { category_id: 'cat-vestuario',   name: 'Vestuário',    color: '#EC4899', icon: '👕' },
  { category_id: 'cat-educacao',    name: 'Educação',     color: '#F59E0B', icon: '📚' },
  { category_id: 'cat-outros',      name: 'Outros',       color: '#6B7280', icon: '📦' },
];

function expenseFileName(year) {
  return `expenses_${year}.json`;
}

function currentYear() {
  return new Date().getFullYear().toString();
}

const DataContext = createContext(null);

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be inside DataProvider');
  return ctx;
}

export function DataProvider({ children }) {
  const { getAccessToken } = useAuth();
  const { dek, dekVersion, status } = useVault();

  const [expenses, setExpenses] = useState([]);
  const [incomes, setIncomes] = useState([]);
  const [categories, setCategories] = useState([]);
  const [goals, setGoals] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedYear, setSelectedYear] = useState(currentYear);

  // ── Core fetch ──────────────────────────────────────────────────────────────

  const fetchAll = useCallback(async (year) => {
    if (!dek || status !== 'unlocked') {
      setExpenses([]);
      setIncomes([]);
      setCategories([]);
      setGoals([]);
      return;
    }

    setLoading(true);
    try {
      const token = await getAccessToken();
      const [rawExpenses, rawIncomes, cats, gls] = await Promise.all([
        drive.readFile(token, expenseFileName(year)),
        drive.readFile(token, incomeFileName(year)),
        drive.readFile(token, 'categories.json'),
        drive.readFile(token, 'goals.json'),
      ]);

      let resolvedCats = cats;
      if (!resolvedCats) {
        try {
          await drive.writeFile(token, 'categories.json', DEFAULT_CATEGORIES);
        } catch { /* use in-memory */ }
        resolvedCats = DEFAULT_CATEGORIES;
      }

      setCategories(resolvedCats);
      setGoals(gls ?? []);

      if (rawExpenses && rawExpenses.length > 0) {
        const decrypted = await decryptExpenses(dek, rawExpenses);
        setExpenses(decrypted);
      } else {
        setExpenses([]);
      }

      if (rawIncomes && rawIncomes.length > 0) {
        setIncomes(await decryptIncomes(dek, rawIncomes));
      } else {
        setIncomes([]);
      }
    } catch (e) {
      console.error('DataContext fetch error:', e);
    } finally {
      setLoading(false);
    }
  }, [status, dek, getAccessToken]);

  useEffect(() => {
    if (status === 'unlocked') fetchAll(selectedYear);
    if (status === 'locked' || status === 'loading') { setExpenses([]); setIncomes([]); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, dekVersion, selectedYear]);

  const refresh = useCallback(() => fetchAll(selectedYear), [fetchAll, selectedYear]);

  // ── Helpers ─────────────────────────────────────────────────────────────────

  const persistExpenses = useCallback(async (next, year) => {
    // Strip decrypted plaintext before uploading to Drive
    const safe = next.map(({ description, value_usd, value_brl, ...rest }) => rest);
    const token = await getAccessToken();
    await drive.writeFile(token, expenseFileName(year), safe);
  }, [getAccessToken]);

  // ── CRUD: Expenses ──────────────────────────────────────────────────────────

  const addExpense = useCallback(async (fields) => {
    if (!dek) throw new Error('Vault locked');
    const encFields = await encryptExpenseFields(dek, fields);
    const expense = {
      expense_id: crypto.randomUUID(),
      date: fields.date,
      category_id: fields.category_id ?? null,
      ...encFields,
      description: fields.description,
      value_usd: fields.value_usd,
      value_brl: fields.value_brl,
      created_at: new Date().toISOString(),
    };

    const year = fields.date.slice(0, 4);
    if (year === selectedYear) {
      const next = [...expenses, expense];
      setExpenses(next);
      await persistExpenses(next, year);
    } else {
      const token = await getAccessToken();
      const raw = (await drive.readFile(token, expenseFileName(year))) ?? [];
      const safe = [...raw, { ...expense, description: undefined, value_usd: undefined, value_brl: undefined }];
      await drive.writeFile(token, expenseFileName(year), safe.map(
        ({ description: _d, value_usd: _u, value_brl: _b, ...rest }) => rest,
      ));
    }
  }, [expenses, selectedYear, getAccessToken, dek, persistExpenses]);

  const updateExpense = useCallback(async (expense_id, fields) => {
    if (!dek) throw new Error('Vault locked');
    const encFields = await encryptExpenseFields(dek, fields);
    const next = expenses.map(e => e.expense_id === expense_id ? {
      ...e,
      date: fields.date,
      category_id: fields.category_id ?? null,
      ...encFields,
      description: fields.description,
      value_usd: fields.value_usd,
      value_brl: fields.value_brl,
    } : e);
    setExpenses(next);
    await persistExpenses(next, selectedYear);
  }, [expenses, selectedYear, dek, persistExpenses]);

  const updateExpenseCat = useCallback(async (expense_id, category_id) => {
    const next = expenses.map(e =>
      e.expense_id === expense_id ? { ...e, category_id } : e,
    );
    setExpenses(next);
    await persistExpenses(next, selectedYear);
  }, [expenses, selectedYear, persistExpenses]);

  const deleteExpense = useCallback(async (expense_id) => {
    const next = expenses.filter(e => e.expense_id !== expense_id);
    setExpenses(next);
    await persistExpenses(next, selectedYear);
  }, [expenses, selectedYear, persistExpenses]);

  // ── CRUD: Incomes (receitas, mesmo incomes_<ano>.json do Android) ───────────

  const persistIncomes = useCallback(async (next, year) => {
    const token = await getAccessToken();
    await drive.writeFile(token, incomeFileName(year), stripIncomePlaintext(next));
  }, [getAccessToken]);

  const addIncome = useCallback(async (fields) => {
    if (!dek) throw new Error('Vault locked');
    const encFields = await encryptIncomeFields(dek, fields);
    const income = {
      income_id: crypto.randomUUID(),
      date: fields.date,
      ...encFields,
      source: fields.source,
      value_brl: fields.value_brl,
      created_at: new Date().toISOString(),
    };

    const year = fields.date.slice(0, 4);
    if (year === selectedYear) {
      const next = [...incomes, income];
      setIncomes(next);
      await persistIncomes(next, year);
    } else {
      const token = await getAccessToken();
      const raw = (await drive.readFile(token, incomeFileName(year))) ?? [];
      await drive.writeFile(token, incomeFileName(year), stripIncomePlaintext([...raw, income]));
    }
  }, [incomes, selectedYear, getAccessToken, dek, persistIncomes]);

  const updateIncome = useCallback(async (income_id, fields) => {
    if (!dek) throw new Error('Vault locked');
    const encFields = await encryptIncomeFields(dek, fields);
    const next = incomes.map(i => i.income_id === income_id ? {
      ...i,
      date: fields.date,
      ...encFields,
      source: fields.source,
      value_brl: fields.value_brl,
    } : i);
    setIncomes(next);
    await persistIncomes(next, selectedYear);
  }, [incomes, selectedYear, dek, persistIncomes]);

  const deleteIncome = useCallback(async (income_id) => {
    const next = incomes.filter(i => i.income_id !== income_id);
    setIncomes(next);
    await persistIncomes(next, selectedYear);
  }, [incomes, selectedYear, persistIncomes]);

  // ── CRUD: Categories ────────────────────────────────────────────────────────

  const addCategory = useCallback(async (fields) => {
    const cat = { category_id: crypto.randomUUID(), ...fields };
    const next = [...categories, cat];
    setCategories(next);
    const token = await getAccessToken();
    await drive.writeFile(token, 'categories.json', next);
  }, [categories, getAccessToken]);

  const deleteCategory = useCallback(async (category_id) => {
    const next = categories.filter(c => c.category_id !== category_id);
    setCategories(next);
    const token = await getAccessToken();
    await drive.writeFile(token, 'categories.json', next);
  }, [categories, getAccessToken]);

  // ── CRUD: Goals ─────────────────────────────────────────────────────────────

  const addGoal = useCallback(async (fields) => {
    const goal = { goal_id: crypto.randomUUID(), ...fields };
    const next = [...goals, goal];
    setGoals(next);
    const token = await getAccessToken();
    await drive.writeFile(token, 'goals.json', next);
  }, [goals, getAccessToken]);

  const deleteGoal = useCallback(async (goal_id) => {
    const next = goals.filter(g => g.goal_id !== goal_id);
    setGoals(next);
    const token = await getAccessToken();
    await drive.writeFile(token, 'goals.json', next);
  }, [goals, getAccessToken]);

  return (
    <DataContext.Provider value={{
      expenses, incomes, categories, goals, loading,
      selectedYear, setSelectedYear,
      refresh,
      addExpense, updateExpense, updateExpenseCat, deleteExpense,
      addIncome, updateIncome, deleteIncome,
      addCategory, deleteCategory,
      addGoal, deleteGoal,
    }}>
      {children}
    </DataContext.Provider>
  );
}
