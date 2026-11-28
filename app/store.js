// store.js — the household's books: state, persistence and sums.
//
// Tallyhouse keeps its ledger in the browser's local storage, so the
// figures a family enters stay on their own machine and are still there
// when they come back. On first run the store is seeded from data.js.
// Every page reads its numbers through the aggregate helpers here, so a
// transaction added anywhere is reflected everywhere at once.

import { DEFAULT_BUDGETS, DEFAULT_GOALS, EXPENSE_CATEGORIES, seedTransactions } from './data.js';

const STORAGE_KEY = 'tallyhouse-books-v1';

let state = null;

function freshState() {
  return {
    transactions: seedTransactions(),
    budgets: { ...DEFAULT_BUDGETS },
    goals: DEFAULT_GOALS.map((g) => ({ ...g })),
  };
}

export function loadState() {
  if (state) return state;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.transactions) && parsed.budgets && Array.isArray(parsed.goals)) {
        state = parsed;
        return state;
      }
    }
  } catch (err) {
    // Storage unavailable (private mode, file quirks): fall through to seed.
  }
  state = freshState();
  saveState();
  return state;
}

export function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    // Nowhere to save; the in-memory books still work for this visit.
  }
}

export function resetState() {
  state = freshState();
  saveState();
  return state;
}

// --- Ledger edits -------------------------------------------------------

export function addTransaction(txn) {
  const books = loadState();
  const id = `txn-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
  books.transactions.push({ id, ...txn });
  books.transactions.sort((a, b) => (a.date < b.date ? -1 : 1));
  saveState();
  return id;
}

export function updateTransaction(id, patch) {
  const books = loadState();
  const row = books.transactions.find((t) => t.id === id);
  if (row) Object.assign(row, patch);
  books.transactions.sort((a, b) => (a.date < b.date ? -1 : 1));
  saveState();
}

export function deleteTransaction(id) {
  const books = loadState();
  books.transactions = books.transactions.filter((t) => t.id !== id);
  saveState();
}

export function setBudget(categoryId, limit) {
  const books = loadState();
  books.budgets[categoryId] = Math.max(0, Math.round(limit));
  saveState();
}

export function addGoal(goal) {
  const books = loadState();
  books.goals.push({ id: `goal-${Date.now()}`, ...goal });
  saveState();
}

export function contributeToGoal(id, amount) {
  const books = loadState();
  const goal = books.goals.find((g) => g.id === id);
  if (goal) goal.saved = Math.max(0, Math.round((goal.saved + amount) * 100) / 100);
  saveState();
}

export function deleteGoal(id) {
  const books = loadState();
  books.goals = books.goals.filter((g) => g.id !== id);
  saveState();
}

// --- Reading the books --------------------------------------------------

export function monthKey(dateIso) {
  return dateIso.slice(0, 7); // 'YYYY-MM'
}

export function currentMonthKey() {
  const now = new Date();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  return `${now.getFullYear()}-${mm}`;
}

export function shiftMonth(key, delta) {
  const [y, m] = key.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${d.getFullYear()}-${mm}`;
}

export function monthLabel(key) {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
}

// The months that hold at least one transaction, oldest first.
export function ledgerMonths() {
  const books = loadState();
  const keys = new Set(books.transactions.map((t) => monthKey(t.date)));
  return [...keys].sort();
}

export function transactionsInMonth(key) {
  return loadState().transactions.filter((t) => monthKey(t.date) === key);
}

export function sumWhere(txns, pred) {
  return txns.filter(pred).reduce((acc, t) => acc + t.amount, 0);
}

// Income, spending and what's left, for one month.
export function monthSummary(key) {
  const txns = transactionsInMonth(key);
  const income = sumWhere(txns, (t) => t.type === 'income');
  const expenses = sumWhere(txns, (t) => t.type === 'expense');
  return {
    income,
    expenses,
    net: income - expenses,
    savingsRate: income > 0 ? ((income - expenses) / income) * 100 : 0,
    count: txns.length,
  };
}

// Spending per expense category for one month, biggest first, zero-spend
// categories included so the budgets page can show every row.
export function categoryTotals(key) {
  const txns = transactionsInMonth(key).filter((t) => t.type === 'expense');
  return EXPENSE_CATEGORIES.map((cat) => ({
    category: cat,
    spent: sumWhere(txns, (t) => t.category === cat.id),
  })).sort((a, b) => b.spent - a.spent);
}

// Income and spending for each of the last `count` months ending at `key`.
export function trendSeries(endKey, count) {
  const rows = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    const key = shiftMonth(endKey, -i);
    const s = monthSummary(key);
    rows.push({ key, label: monthLabel(key), ...s });
  }
  return rows;
}

// Average monthly surplus over the months that have both income and
// spending — the honest basis for goal projections.
export function averageMonthlySurplus() {
  const months = ledgerMonths().filter((key) => {
    const s = monthSummary(key);
    return s.income > 0 && s.expenses > 0;
  });
  if (months.length === 0) return 0;
  const total = months.reduce((acc, key) => acc + monthSummary(key).net, 0);
  return total / months.length;
}

// --- Formatting -----------------------------------------------------------

const currency = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
});

const currencyWhole = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});

export function fmt(amount) {
  return currency.format(amount);
}

export function fmtWhole(amount) {
  return currencyWhole.format(amount);
}

export function fmtDate(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

export function fmtDateFull(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}
