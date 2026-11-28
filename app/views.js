// views.js — what each page of Tallyhouse shows.
//
// One render function per route, each returning the HTML for the page's
// main region. The figures all come from store.js aggregates over the
// live ledger, so a page can never disagree with another about the
// numbers. Buttons and forms carry data-action / ids that main.js wires
// to the store; rendering itself never changes the books.

import {
  ALL_CATEGORIES,
  EXPENSE_CATEGORIES,
  RECURRING_BILLS,
  categoryById,
} from './data.js';
import {
  averageMonthlySurplus,
  categoryTotals,
  currentMonthKey,
  fmt,
  fmtDate,
  fmtDateFull,
  fmtWhole,
  loadState,
  monthKey,
  monthLabel,
  monthSummary,
  shiftMonth,
  transactionsInMonth,
  trendSeries,
} from './store.js';
import { cumulativeLine, donutChart, monthlyBars, progressRing } from './charts.js';

// Small pieces of view state the router keeps between renders.
export const ui = {
  month: null, // 'YYYY-MM' being viewed; set by main.js on first load
  ledger: { search: '', category: 'all', type: 'all', editingId: null },
};

export function esc(text) {
  return String(text ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function monthNav(key) {
  return `<div class="month-nav" role="group" aria-label="Choose month">
    <button class="btn btn-ghost" data-action="month-prev" aria-label="Previous month">‹</button>
    <span class="month-name">${monthLabel(key)}</span>
    <button class="btn btn-ghost" data-action="month-next" aria-label="Next month">›</button>
    ${key === currentMonthKey() ? '<span class="tag">this month</span>' : `<button class="btn btn-small" data-action="month-today">Back to ${monthLabel(currentMonthKey())}</button>`}
  </div>`;
}

function statCard(label, value, sub, tone) {
  return `<section class="card stat ${tone ?? ''}">
    <p class="stat-label">${label}</p>
    <p class="stat-value">${value}</p>
    <p class="stat-sub">${sub}</p>
  </section>`;
}

function barRow(label, colour, spent, limit, rightText) {
  const pct = limit > 0 ? Math.min((spent / limit) * 100, 100) : 0;
  const over = limit > 0 && spent > limit;
  return `<div class="bar-row">
    <div class="bar-head">
      <span class="bar-name"><span class="dot" style="background:${colour}"></span>${label}</span>
      <span class="bar-figures ${over ? 'over' : ''}">${rightText}</span>
    </div>
    <div class="bar-track"><div class="bar-fill ${over ? 'fill-over' : ''}" style="width:${pct.toFixed(1)}%;background:${over ? '#c1443c' : colour}"></div></div>
  </div>`;
}

function txnRow(t, withActions) {
  const cat = categoryById(t.category);
  const sign = t.type === 'income' ? '+' : '−';
  const actions = withActions
    ? `<span class="row-actions">
        <button class="btn btn-small" data-action="edit-txn" data-id="${t.id}">Edit</button>
        <button class="btn btn-small btn-danger" data-action="delete-txn" data-id="${t.id}">Delete</button>
      </span>`
    : '';
  return `<li class="txn">
    <span class="txn-date">${fmtDate(t.date)}</span>
    <span class="txn-main">
      <span class="txn-desc">${esc(t.description)}</span>
      <span class="txn-cat"><span class="dot" style="background:${cat.colour}"></span>${cat.name}</span>
    </span>
    <span class="txn-amount ${t.type}">${sign}${fmt(t.amount)}</span>
    ${actions}
  </li>`;
}

// --- Dashboard ------------------------------------------------------------

export function viewDashboard() {
  const key = ui.month;
  const books = loadState();
  const s = monthSummary(key);
  const totals = categoryTotals(key);
  const spentCats = totals.filter((r) => r.spent > 0);
  const txns = transactionsInMonth(key).slice().sort((a, b) => (a.date < b.date ? 1 : -1));
  const budgetTotal = EXPENSE_CATEGORIES.reduce((acc, c) => acc + (books.budgets[c.id] ?? 0), 0);

  // Cumulative spending line for the month.
  const [yy, mm] = key.split('-').map(Number);
  const daysInMonth = new Date(yy, mm, 0).getDate();
  const expenseTxns = transactionsInMonth(key).filter((t) => t.type === 'expense');
  const lastDay = expenseTxns.length ? Math.max(...expenseTxns.map((t) => Number(t.date.slice(8, 10)))) : 1;
  const points = [];
  let running = 0;
  for (let d = 1; d <= Math.min(lastDay, daysInMonth); d += 1) {
    running += expenseTxns.filter((t) => Number(t.date.slice(8, 10)) === d).reduce((a, t) => a + t.amount, 0);
    points.push({ day: d, total: Math.round(running * 100) / 100 });
  }

  // Bills: paid when the payee appears in this month's ledger.
  const todayKey = currentMonthKey();
  const todayDay = new Date().getDate();
  const billRows = RECURRING_BILLS.map((bill) => {
    const paid = transactionsInMonth(key).find((t) => t.description === bill.payee);
    let status;
    if (paid) status = `<span class="bill-status paid">Paid ${fmtDate(paid.date)}</span>`;
    else if (key < todayKey) status = '<span class="bill-status missed">Not recorded</span>';
    else if (key > todayKey || bill.day > todayDay) status = `<span class="bill-status due">Due the ${bill.day}th</span>`;
    else status = '<span class="bill-status due-now">Due now</span>';
    return `<li class="bill">
      <span class="bill-main"><span class="bill-payee">${esc(bill.payee)}</span>
      <span class="bill-cat">${categoryById(bill.category).name}</span></span>
      <span class="bill-amount">${fmt(bill.amount)}</span>${status}</li>`;
  }).join('');

  const topBudgets = totals.slice(0, 5).map((r) => {
    const limit = books.budgets[r.category.id] ?? 0;
    return barRow(r.category.name, r.category.colour, r.spent, limit, `${fmtWhole(r.spent)} of ${fmtWhole(limit)}`);
  }).join('');

  const goalCards = books.goals.map((g) => {
    const frac = g.target > 0 ? g.saved / g.target : 0;
    return `<div class="goal-mini">
      ${progressRing(frac, '#2f6f4e')}
      <div><p class="goal-mini-name">${esc(g.name)}</p>
      <p class="goal-mini-fig">${fmtWhole(g.saved)} of ${fmtWhole(g.target)}</p>
      <p class="goal-mini-sub">${fmtWhole(Math.max(g.target - g.saved, 0))} to go · saving ${fmtWhole(g.monthly)}/month</p></div>
    </div>`;
  }).join('');

  const donut = donutChart(
    spentCats.map((r) => ({ label: r.category.name, value: r.spent, colour: r.category.colour })),
    'spent',
    fmtWhole(s.expenses),
  );
  const legend = spentCats.map((r) => `<li><span class="dot" style="background:${r.category.colour}"></span>${r.category.name}<span class="legend-fig">${fmtWhole(r.spent)}</span></li>`).join('');

  return `
  <div class="page-head">
    <div><h1>The house books</h1><p class="lede">Every dollar the household brings in and lays out, kept in one place.</p></div>
    ${monthNav(key)}
  </div>
  <div class="grid stats">
    ${statCard('Money in', fmt(s.income), `${txns.filter((t) => t.type === 'income').length} payments in`, 'tone-in')}
    ${statCard('Money out', fmt(s.expenses), `${txns.filter((t) => t.type === 'expense').length} payments out`, 'tone-out')}
    ${statCard('Left over', fmt(s.net), s.net >= 0 ? 'kept this month' : 'overspent this month', s.net >= 0 ? 'tone-good' : 'tone-bad')}
    ${statCard('Savings rate', `${s.savingsRate.toFixed(1)}%`, `of income kept · aim for 20%`, '')}
  </div>
  <div class="grid two">
    <section class="card">
      <h2>Where the money went</h2>
      <div class="donut-wrap">${donut}<ul class="legend">${legend || '<li>Nothing spent yet this month.</li>'}</ul></div>
    </section>
    <section class="card">
      <h2>How the month unfolded</h2>
      ${cumulativeLine(points, budgetTotal, fmtWhole)}
      <p class="card-note">Spending day by day against the month's total budget of ${fmtWhole(budgetTotal)}. A line that flattens early is a month under control.</p>
    </section>
  </div>
  <div class="grid two">
    <section class="card">
      <h2>Budgets at a glance</h2>
      ${topBudgets}
      <p class="card-link"><a href="#/budgets">See every category budget →</a></p>
    </section>
    <section class="card">
      <h2>The regular bills</h2>
      <ul class="bills">${billRows}</ul>
    </section>
  </div>
  <div class="grid two">
    <section class="card">
      <h2>Savings goals</h2>
      ${goalCards}
      <p class="card-link"><a href="#/goals">Add to a goal →</a></p>
    </section>
    <section class="card">
      <h2>Latest entries</h2>
      <ul class="txns">${txns.slice(0, 7).map((t) => txnRow(t, false)).join('') || '<li class="empty">No entries this month yet.</li>'}</ul>
      <p class="card-link"><a href="#/ledger">Open the full ledger →</a></p>
    </section>
  </div>`;
}

// --- Ledger -----------------------------------------------------------------

function categoryOptions(selected, type) {
  const list = type === 'income'
    ? ALL_CATEGORIES.filter((c) => c.group === 'income')
    : EXPENSE_CATEGORIES;
  return list.map((c) => `<option value="${c.id}" ${c.id === selected ? 'selected' : ''}>${c.name}</option>`).join('');
}

export function viewLedger() {
  const f = ui.ledger;
  const books = loadState();
  const editing = f.editingId ? books.transactions.find((t) => t.id === f.editingId) : null;
  const today = new Date();
  const todayIso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

  const filtered = books.transactions
    .filter((t) => (f.type === 'all' ? true : t.type === f.type))
    .filter((t) => (f.category === 'all' ? true : t.category === f.category))
    .filter((t) => (f.search ? t.description.toLowerCase().includes(f.search.toLowerCase()) : true))
    .slice()
    .sort((a, b) => (a.date < b.date ? 1 : -1));

  const fin = filtered.filter((t) => t.type === 'income').reduce((a, t) => a + t.amount, 0);
  const fout = filtered.filter((t) => t.type === 'expense').reduce((a, t) => a + t.amount, 0);

  return `
  <div class="page-head">
    <div><h1>The ledger</h1><p class="lede">Add what comes in and what goes out; every other page reads from here.</p></div>
  </div>
  <section class="card">
    <h2>${editing ? 'Edit entry' : 'Add an entry'}</h2>
    <form id="txn-form" class="txn-form">
      <label>Date<input type="date" id="f-date" required value="${editing ? editing.date : todayIso}"></label>
      <label>Type
        <select id="f-type">
          <option value="expense" ${editing && editing.type === 'expense' ? 'selected' : ''}>Money out</option>
          <option value="income" ${editing && editing.type === 'income' ? 'selected' : ''}>Money in</option>
        </select>
      </label>
      <label>Category<select id="f-category">${categoryOptions(editing ? editing.category : 'groceries', editing ? editing.type : 'expense')}</select></label>
      <label class="grow">Description<input type="text" id="f-desc" required maxlength="80" placeholder="e.g. Weekly shop — Green Basket Grocers" value="${editing ? esc(editing.description) : ''}"></label>
      <label>Amount $<input type="number" id="f-amount" required min="0.01" step="0.01" placeholder="0.00" value="${editing ? editing.amount : ''}"></label>
      <div class="form-actions">
        <button class="btn btn-primary" type="submit">${editing ? 'Save changes' : 'Add entry'}</button>
        ${editing ? '<button class="btn" type="button" data-action="cancel-edit">Cancel</button>' : ''}
      </div>
    </form>
  </section>
  <section class="card">
    <div class="ledger-tools">
      <label>Search<input type="search" id="f-search" placeholder="Search descriptions…" value="${esc(f.search)}"></label>
      <label>Category
        <select id="f-filter-cat">
          <option value="all">All categories</option>
          ${ALL_CATEGORIES.map((c) => `<option value="${c.id}" ${f.category === c.id ? 'selected' : ''}>${c.name}</option>`).join('')}
        </select>
      </label>
      <label>Type
        <select id="f-filter-type">
          <option value="all" ${f.type === 'all' ? 'selected' : ''}>In and out</option>
          <option value="expense" ${f.type === 'expense' ? 'selected' : ''}>Money out</option>
          <option value="income" ${f.type === 'income' ? 'selected' : ''}>Money in</option>
        </select>
      </label>
    </div>
    <p class="ledger-summary">Showing ${filtered.length} of ${books.transactions.length} entries · in ${fmt(fin)} · out ${fmt(fout)} · net ${fmt(fin - fout)}</p>
    <ul class="txns txns-full">${filtered.slice(0, 120).map((t) => txnRow(t, true)).join('') || '<li class="empty">No entries match. Add one above, or loosen the filters.</li>'}</ul>
    ${filtered.length > 120 ? '<p class="card-note">Only the newest 120 matches are shown; the totals above cover them all.</p>' : ''}
  </section>`;
}

// --- Budgets ------------------------------------------------------------------

export function viewBudgets() {
  const key = ui.month;
  const books = loadState();
  const s = monthSummary(key);
  const totals = categoryTotals(key);
  const totalBudget = totals.reduce((a, r) => a + (books.budgets[r.category.id] ?? 0), 0);
  const totalSpent = totals.reduce((a, r) => a + r.spent, 0);

  const rows = totals.map((r) => {
    const limit = books.budgets[r.category.id] ?? 0;
    const over = r.spent > limit && limit > 0;
    const pct = limit > 0 ? Math.round((r.spent / limit) * 100) : 0;
    return `<div class="budget-row">
      ${barRow(r.category.name, r.category.colour, r.spent, limit, `${fmt(r.spent)} of ${fmtWhole(limit)} · ${limit > 0 ? `${pct}%` : 'no limit set'}`)}
      <form class="budget-edit" data-budget-form="${r.category.id}">
        <label class="sr-only" for="b-${r.category.id}">Monthly limit for ${r.category.name}</label>
        <span class="budget-input">$<input id="b-${r.category.id}" type="number" min="0" step="5" value="${limit}"></span>
        <button class="btn btn-small" type="submit">Set limit</button>
        ${over ? `<span class="over-note">${fmt(r.spent - limit)} over</span>` : ''}
      </form>
    </div>`;
  }).join('');

  // The 50/30/20 view: needs, wants, and what was kept, as shares of income.
  const needs = totals.filter((r) => r.category.group === 'needs').reduce((a, r) => a + r.spent, 0);
  const wants = totals.filter((r) => r.category.group === 'wants').reduce((a, r) => a + r.spent, 0);
  const kept = Math.max(s.net, 0);
  const share = (v) => (s.income > 0 ? (v / s.income) * 100 : 0);
  const splitRow = (label, colour, value, target) => `
    <div class="bar-row">
      <div class="bar-head"><span class="bar-name"><span class="dot" style="background:${colour}"></span>${label}</span>
      <span class="bar-figures">${fmtWhole(value)} · ${share(value).toFixed(0)}% of income (guide ${target}%)</span></div>
      <div class="bar-track"><div class="bar-fill" style="width:${Math.min(share(value) * 2, 100).toFixed(1)}%;background:${colour}"></div></div>
    </div>`;

  return `
  <div class="page-head">
    <div><h1>Category budgets</h1><p class="lede">A limit for each kind of spending, watched against the month as it happens.</p></div>
    ${monthNav(key)}
  </div>
  <div class="grid stats">
    ${statCard('Budgeted', fmtWhole(totalBudget), 'across all categories', '')}
    ${statCard('Spent', fmtWhole(totalSpent), `of ${monthLabel(key)} so far`, 'tone-out')}
    ${statCard('Budget left', fmtWhole(totalBudget - totalSpent), totalSpent <= totalBudget ? 'still in hand' : 'over the month’s budget', totalSpent <= totalBudget ? 'tone-good' : 'tone-bad')}
    ${statCard('Categories over', String(totals.filter((r) => (books.budgets[r.category.id] ?? 0) > 0 && r.spent > books.budgets[r.category.id]).length), 'of ' + totals.length + ' watched', '')}
  </div>
  <section class="card">
    <h2>Each category, watched</h2>
    ${rows}
  </section>
  <section class="card">
    <h2>The 50 / 30 / 20 guide</h2>
    <p class="card-note">A common rule of thumb: about half of income on needs, a third on wants, a fifth kept. Here is ${monthLabel(key)} against it — the bars are scaled so the guide share fills half the track.</p>
    ${splitRow('Needs — rent, food, bills, getting around', '#2f6f4e', needs, 50)}
    ${splitRow('Wants — eating out, fun, treats', '#e07a5f', wants, 30)}
    ${splitRow('Kept — what was left over', '#bc6c25', kept, 20)}
  </section>`;
}

// --- Goals ----------------------------------------------------------------------

export function viewGoals() {
  const books = loadState();
  const surplus = averageMonthlySurplus();
  const cards = books.goals.map((g) => {
    const remaining = Math.max(g.target - g.saved, 0);
    const frac = g.target > 0 ? g.saved / g.target : 0;
    const monthsAtRate = g.monthly > 0 ? Math.ceil(remaining / g.monthly) : null;
    const eta = monthsAtRate !== null && remaining > 0
      ? new Date(new Date().getFullYear(), new Date().getMonth() + monthsAtRate, 1)
          .toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
      : null;
    return `<section class="card goal-card">
      <div class="goal-top">${progressRing(frac, '#bc6c25')}
        <div>
          <h2>${esc(g.name)}</h2>
          <p class="goal-note">${esc(g.note)}</p>
          <p class="goal-figs"><strong>${fmt(g.saved)}</strong> saved of ${fmt(g.target)} · ${fmt(remaining)} to go</p>
          <p class="goal-eta">${remaining <= 0 ? 'Fully funded — time to enjoy it, or set the next one.' : `At ${fmtWhole(g.monthly)} a month it lands around <strong>${eta}</strong>.${surplus > 0 ? ` The house has kept ${fmtWhole(surplus)} a month on average lately.` : ''}`}</p>
        </div>
      </div>
      <form class="goal-form" data-goal-form="${g.id}">
        <label>Add $<input type="number" min="0.01" step="0.01" required placeholder="50.00" data-goal-amount="${g.id}"></label>
        <button class="btn btn-primary btn-small" type="submit">Add to goal</button>
        <button class="btn btn-small" type="button" data-action="goal-monthly" data-id="${g.id}">Add a month’s ${fmtWhole(g.monthly)}</button>
        <button class="btn btn-small btn-danger" type="button" data-action="delete-goal" data-id="${g.id}">Remove goal</button>
      </form>
    </section>`;
  }).join('');

  return `
  <div class="page-head">
    <div><h1>Savings goals</h1><p class="lede">Named pots for the things the house is saving towards, and an honest date for each.</p></div>
  </div>
  <div class="goals-grid">${cards || '<section class="card"><p>No goals yet — set the first one below.</p></section>'}</div>
  <section class="card">
    <h2>Start a new goal</h2>
    <form id="goal-new-form" class="txn-form">
      <label class="grow">Name<input type="text" id="g-name" required maxlength="60" placeholder="e.g. Replace the boiler"></label>
      <label>Target $<input type="number" id="g-target" required min="1" step="1" placeholder="2000"></label>
      <label>Already saved $<input type="number" id="g-saved" min="0" step="0.01" value="0"></label>
      <label>Per month $<input type="number" id="g-monthly" required min="0" step="1" placeholder="100"></label>
      <label class="grow">Note<input type="text" id="g-note" maxlength="120" placeholder="Why, where it is kept, what it covers"></label>
      <div class="form-actions"><button class="btn btn-primary" type="submit">Create goal</button></div>
    </form>
  </section>`;
}

// --- Insights -------------------------------------------------------------------

export function viewInsights() {
  const books = loadState();
  const months = books.transactions.map((t) => monthKey(t.date));
  const latest = months.sort().slice(-1)[0] ?? currentMonthKey();
  const trend = trendSeries(latest, 6);
  const s = monthSummary(latest);
  const totals = categoryTotals(latest);
  const prevKey = shiftMonth(latest, -1);
  const prevTotals = categoryTotals(prevKey);

  const daysWithData = new Set(transactionsInMonth(latest).map((t) => t.date)).size || 1;
  const dailyAvg = s.expenses / daysWithData;
  const biggest = books.transactions.filter((t) => t.type === 'expense').slice().sort((a, b) => b.amount - a.amount)[0];
  const bestMonth = trend.slice().sort((a, b) => b.savingsRate - a.savingsRate)[0];

  // Plain-English observations computed from the books.
  const tips = [];
  const dining = totals.find((r) => r.category.id === 'dining');
  const diningLimit = books.budgets.dining ?? 0;
  if (dining && diningLimit > 0 && dining.spent > diningLimit) {
    tips.push(`Dining out ran ${fmt(dining.spent - diningLimit)} over its ${fmtWhole(diningLimit)} limit in ${monthLabel(latest)}. Two fewer restaurant meals a month would close that gap on its own.`);
  }
  const subs = totals.find((r) => r.category.id === 'subscriptions');
  if (subs && subs.spent > 0) {
    tips.push(`Subscriptions took ${fmt(subs.spent)} in ${monthLabel(latest)} — about ${fmtWhole(subs.spent * 12)} a year. Worth a once-over each quarter: cancel one and the year gains ${fmtWhole(subs.spent * 2)}.`);
  }
  const grown = totals.map((r) => {
    const prev = prevTotals.find((p) => p.category.id === r.category.id);
    return { name: r.category.name, now: r.spent, before: prev ? prev.spent : 0 };
  }).filter((r) => r.before > 40 && r.now > r.before * 1.25).sort((a, b) => (b.now - b.before) - (a.now - a.before))[0];
  if (grown) {
    tips.push(`${grown.name} climbed from ${fmtWhole(grown.before)} in ${monthLabel(prevKey)} to ${fmtWhole(grown.now)} in ${monthLabel(latest)}. A jump that size is worth a look before it becomes the new normal.`);
  }
  if (s.savingsRate >= 20) {
    tips.push(`The house kept ${s.savingsRate.toFixed(1)}% of income in ${monthLabel(latest)} — at or past the 20% guide. Keeping that rate for a year adds roughly ${fmtWhole(s.net * 12)} to the goals above.`);
  } else if (s.income > 0) {
    const wantsTotal = totals.filter((r) => r.category.group === 'wants').reduce((a, r) => a + r.spent, 0);
    const lift = ((wantsTotal * 0.1) / s.income) * 100;
    tips.push(`The house kept ${s.savingsRate.toFixed(1)}% of income in ${monthLabel(latest)}. Trimming the flexible wants by a tenth — ${fmtWhole(wantsTotal * 0.1)} — would lift that by about ${lift.toFixed(1)} points, with no change to the essentials.`);
  }

  const rateRows = trend.map((r) => `<li><span>${r.label}</span><span class="rate-fig ${r.savingsRate >= 20 ? 'good' : ''}">${r.savingsRate.toFixed(1)}% kept · ${fmtWhole(r.net)}</span></li>`).join('');
  const topRows = totals.filter((r) => r.spent > 0).slice(0, 5).map((r) => barRow(r.category.name, r.category.colour, r.spent, Math.max(s.expenses, 1), `${fmt(r.spent)} · ${(s.expenses > 0 ? (r.spent / s.expenses) * 100 : 0).toFixed(0)}% of spending`)).join('');

  return `
  <div class="page-head">
    <div><h1>Insights</h1><p class="lede">The longer view: six months of the house's money, and what it suggests doing next.</p></div>
  </div>
  <section class="card">
    <h2>Income against spending, six months</h2>
    ${monthlyBars(trend, fmtWhole)}
    <p class="card-note">Green is money in, terracotta is money out. A month where green stands taller is a month the house got ahead.</p>
  </section>
  <div class="grid two">
    <section class="card">
      <h2>Savings rate by month</h2>
      <ul class="rates">${rateRows}</ul>
      <p class="card-note">Best of the six: ${bestMonth.label}, keeping ${bestMonth.savingsRate.toFixed(1)}% of income.</p>
    </section>
    <section class="card">
      <h2>Where ${monthLabel(latest)} went</h2>
      ${topRows}
    </section>
  </div>
  <div class="grid stats">
    ${statCard('Average day', fmt(dailyAvg), `spent on days with entries, ${monthLabel(latest)}`, '')}
    ${statCard('Biggest single spend', biggest ? fmt(biggest.amount) : '—', biggest ? `${esc(biggest.description)} · ${fmtDateFull(biggest.date)}` : '', 'tone-out')}
    ${statCard('Months tracked', String(trend.filter((r) => r.count > 0).length), 'with entries in the ledger', '')}
    ${statCard('Kept on average', fmtWhole(averageMonthlySurplus()), 'per month across the ledger', 'tone-good')}
  </div>
  <section class="card">
    <h2>Worth knowing</h2>
    <ul class="tips">${tips.map((t) => `<li>${t}</li>`).join('') || '<li>Add a few entries and this page will start joining the dots.</li>'}</ul>
  </section>`;
}
