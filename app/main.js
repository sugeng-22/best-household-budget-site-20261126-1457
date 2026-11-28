// main.js — the router and the wiring between the pages and the books.
//
// Tallyhouse is one page with five views, switched by the hash in the
// address (#/dashboard, #/ledger, #/budgets, #/goals, #/insights), so
// every section has a link of its own and the back button works. Views
// render HTML from views.js; this file owns the events: month stepping,
// the ledger form and filters, budget limits, goal contributions, and
// the reset in the footer. After any change it simply re-renders, so the
// page always shows the books as they now stand.

import {
  addGoal,
  addTransaction,
  contributeToGoal,
  deleteGoal,
  deleteTransaction,
  loadState,
  resetState,
  setBudget,
  shiftMonth,
  updateTransaction,
} from './store.js';
import {
  ui,
  viewBudgets,
  viewDashboard,
  viewGoals,
  viewInsights,
  viewLedger,
} from './views.js';
import { INCOME_CATEGORIES, EXPENSE_CATEGORIES } from './data.js';

const ROUTES = {
  dashboard: viewDashboard,
  ledger: viewLedger,
  budgets: viewBudgets,
  goals: viewGoals,
  insights: viewInsights,
};

function routeFromHash() {
  const name = window.location.hash.replace(/^#\/?/, '').split('?')[0];
  return ROUTES[name] ? name : 'dashboard';
}

function render() {
  const route = routeFromHash();
  document.querySelectorAll('.site-nav a').forEach((a) => {
    a.classList.toggle('active', a.dataset.route === route);
  });
  const view = document.getElementById('view');
  view.innerHTML = ROUTES[route]();
  window.scrollTo({ top: 0 });
}

// --- Ledger form helpers --------------------------------------------------

function refreshCategoryOptions() {
  const typeSel = document.getElementById('f-type');
  const catSel = document.getElementById('f-category');
  if (!typeSel || !catSel) return;
  const list = typeSel.value === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  const keep = catSel.value;
  catSel.innerHTML = list.map((c) => `<option value="${c.id}">${c.name}</option>`).join('');
  if (list.some((c) => c.id === keep)) catSel.value = keep;
}

function onTxnSubmit(event) {
  event.preventDefault();
  const amount = Number(document.getElementById('f-amount').value);
  const description = document.getElementById('f-desc').value.trim();
  if (!description || !(amount > 0)) return;
  const txn = {
    date: document.getElementById('f-date').value,
    type: document.getElementById('f-type').value,
    category: document.getElementById('f-category').value,
    description,
    amount: Math.round(amount * 100) / 100,
  };
  if (ui.ledger.editingId) {
    updateTransaction(ui.ledger.editingId, txn);
    ui.ledger.editingId = null;
  } else {
    addTransaction(txn);
  }
  render();
}

// --- One delegated listener for every control -----------------------------

document.addEventListener('click', (event) => {
  const el = event.target.closest('[data-action]');
  if (!el) return;
  const action = el.dataset.action;
  if (action === 'month-prev') { ui.month = shiftMonth(ui.month, -1); render(); }
  if (action === 'month-next') { ui.month = shiftMonth(ui.month, 1); render(); }
  if (action === 'month-today') {
    const now = new Date();
    ui.month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    render();
  }
  if (action === 'delete-txn') { deleteTransaction(el.dataset.id); render(); }
  if (action === 'edit-txn') {
    ui.ledger.editingId = el.dataset.id;
    render();
    document.getElementById('f-desc')?.focus();
  }
  if (action === 'cancel-edit') { ui.ledger.editingId = null; render(); }
  if (action === 'delete-goal') { deleteGoal(el.dataset.id); render(); }
  if (action === 'goal-monthly') {
    const goal = loadState().goals.find((g) => g.id === el.dataset.id);
    if (goal) contributeToGoal(goal.id, goal.monthly);
    render();
  }
  if (action === 'reset-data') {
    if (window.confirm('Replace the current books with the fresh sample household? Entries you added will be cleared.')) {
      resetState();
      ui.ledger.editingId = null;
      render();
    }
  }
});

document.addEventListener('submit', (event) => {
  const form = event.target;
  if (form.id === 'txn-form') onTxnSubmit(event);
  if (form.dataset.budgetForm) {
    event.preventDefault();
    const input = form.querySelector('input[type="number"]');
    setBudget(form.dataset.budgetForm, Number(input.value));
    render();
  }
  if (form.dataset.goalForm) {
    event.preventDefault();
    const input = form.querySelector(`[data-goal-amount="${form.dataset.goalForm}"]`);
    const amount = Number(input.value);
    if (amount > 0) contributeToGoal(form.dataset.goalForm, amount);
    render();
  }
  if (form.id === 'goal-new-form') {
    event.preventDefault();
    const name = document.getElementById('g-name').value.trim();
    const target = Number(document.getElementById('g-target').value);
    if (!name || !(target > 0)) return;
    addGoal({
      name,
      note: document.getElementById('g-note').value.trim() || 'A new pot for the house.',
      target,
      saved: Math.max(0, Number(document.getElementById('g-saved').value) || 0),
      monthly: Math.max(0, Number(document.getElementById('g-monthly').value) || 0),
    });
    render();
  }
});

document.addEventListener('change', (event) => {
  if (event.target.id === 'f-type') refreshCategoryOptions();
  if (event.target.id === 'f-filter-cat') { ui.ledger.category = event.target.value; render(); }
  if (event.target.id === 'f-filter-type') { ui.ledger.type = event.target.value; render(); }
});

document.addEventListener('input', (event) => {
  if (event.target.id === 'f-search') {
    ui.ledger.search = event.target.value;
    // Re-rendering would lose the caret, so update the list in place by
    // re-rendering only when the search box is not the focused element's
    // problem: simplest reliable path is a soft re-render that restores
    // focus and caret below.
    const pos = event.target.selectionStart;
    render();
    const box = document.getElementById('f-search');
    if (box) {
      box.focus();
      box.setSelectionRange(pos, pos);
    }
  }
});

// --- Start ------------------------------------------------------------------

loadState();
{
  const now = new Date();
  ui.month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}
window.addEventListener('hashchange', render);
render();
