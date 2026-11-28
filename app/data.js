// data.js — the vocabulary of the house's money, plus the sample ledger.
//
// Everything Tallyhouse shows derives from the transactions built here on
// first run (or restored from local storage afterwards). The seed ledger
// is generated, not typed out entry by entry: fixed anchor payments (rent,
// salary, the utility bills) with exact amounts, and everyday spending
// drawn from per-category patterns by a seeded random generator, so every
// fresh visitor sees the same realistic six months, June to November 2026.

// The expense categories a household actually spends on. `group` places
// each one in the 50/30/20 split: needs, wants, or savings.
export const EXPENSE_CATEGORIES = [
  { id: 'housing', name: 'Housing & Rent', colour: '#2f6f4e', group: 'needs' },
  { id: 'groceries', name: 'Groceries', colour: '#7fb069', group: 'needs' },
  { id: 'utilities', name: 'Utilities & Bills', colour: '#4c956c', group: 'needs' },
  { id: 'transport', name: 'Transport', colour: '#52796f', group: 'needs' },
  { id: 'health', name: 'Health & Care', colour: '#84a98c', group: 'needs' },
  { id: 'dining', name: 'Dining Out', colour: '#e07a5f', group: 'wants' },
  { id: 'entertainment', name: 'Entertainment', colour: '#f2cc8f', group: 'wants' },
  { id: 'shopping', name: 'Shopping', colour: '#d9a05b', group: 'wants' },
  { id: 'subscriptions', name: 'Subscriptions', colour: '#bc6c25', group: 'wants' },
  { id: 'travel', name: 'Travel & Days Out', colour: '#606c38', group: 'wants' },
  { id: 'personal', name: 'Personal & Home', colour: '#9b5de5', group: 'wants' },
  { id: 'other', name: 'Everything Else', colour: '#8d99ae', group: 'wants' },
];

export const INCOME_CATEGORIES = [
  { id: 'salary', name: 'Salary', colour: '#1d6a4f', group: 'income' },
  { id: 'freelance', name: 'Freelance & Side Work', colour: '#40916c', group: 'income' },
  { id: 'interest', name: 'Interest & Refunds', colour: '#74c69d', group: 'income' },
];

export const ALL_CATEGORIES = [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES];

export function categoryById(id) {
  return ALL_CATEGORIES.find((c) => c.id === id) ?? ALL_CATEGORIES[ALL_CATEGORIES.length - 1];
}

// Sensible starting monthly limits, in dollars, for each expense category.
export const DEFAULT_BUDGETS = {
  housing: 1450,
  groceries: 620,
  utilities: 260,
  transport: 240,
  health: 180,
  dining: 220,
  entertainment: 150,
  shopping: 260,
  subscriptions: 65,
  travel: 200,
  personal: 140,
  other: 90,
};

// The two savings goals the house starts with.
export const DEFAULT_GOALS = [
  {
    id: 'goal-emergency',
    name: 'Emergency fund',
    note: 'Four months of essential spending, kept in the instant-access account.',
    target: 6000,
    saved: 3850,
    monthly: 250,
  },
  {
    id: 'goal-coast',
    name: 'Week on the coast',
    note: 'A cottage near Whitby next spring, trains and fish and chips included.',
    target: 1200,
    saved: 465,
    monthly: 120,
  },
];

// The fixed bills the house pays every month: payee, category, usual day
// of the month and usual amount. The dashboard marks each one paid when a
// matching transaction exists in the month being viewed.
export const RECURRING_BILLS = [
  { payee: 'Maple Court Lettings — rent', category: 'housing', day: 1, amount: 1450 },
  { payee: 'Northgate Energy — electricity', category: 'utilities', day: 12, amount: 96 },
  { payee: 'Clearwater — water & sewerage', category: 'utilities', day: 15, amount: 48 },
  { payee: 'Fibreline Broadband', category: 'utilities', day: 18, amount: 42 },
  { payee: 'Metro Mobile — two lines', category: 'utilities', day: 20, amount: 55 },
  { payee: 'Streambox Family', category: 'subscriptions', day: 8, amount: 17 },
  { payee: 'PulseFit Gym', category: 'health', day: 5, amount: 39 },
  { payee: 'CityCycle Share', category: 'transport', day: 3, amount: 25 },
];

// A tiny deterministic random source (mulberry32), so the seed ledger is
// the same on every machine and every load.
function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const GROCERY_SHOPS = ['Tesbury Market', 'Green Basket Grocers', 'Al Noor Foods', 'Corner Farm Shop'];
const DINING_PLACES = ['Nonna’s Table', 'The Salty Fox', 'Bao & Broth', 'Café Lumen', 'Taqueria Sol'];
const COFFEE_PLACES = ['Café Lumen', 'Bean There', 'Station Kiosk'];
const SHOPS = ['Hartley & Grey', 'Northwind Outfitters', 'Paper & Thread', 'Juniper Home'];
const FUN = ['Rex Cinema', 'Lane Bowling', 'City Museum', 'Board Game Café'];
const PERSONAL = ['Bloom Pharmacy', 'The Barber’s Chair', 'Willow Beauty Bar', 'Fix-It Hardware'];

function pick(rand, list) {
  return list[Math.floor(rand() * list.length)];
}

function money(rand, low, high) {
  return Math.round((low + rand() * (high - low)) * 100) / 100;
}

function iso(year, month, day) {
  const mm = String(month + 1).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

// Build the six-month sample ledger: June to November 2026.
export function seedTransactions() {
  const rand = mulberry32(20261128);
  const txns = [];
  let seq = 0;
  const add = (date, type, category, description, amount) => {
    seq += 1;
    txns.push({ id: `seed-${seq}`, date, type, category, description, amount });
  };

  for (let m = 0; m < 6; m += 1) {
    const month = 5 + m; // June (5) .. November (10), zero-based
    const year = 2026;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const jitter = () => 0.96 + rand() * 0.09;

    // Income: two salaries and a little freelance work.
    add(iso(year, month, 1), 'income', 'salary', 'Salary — Hartley Design Studio', 2680);
    add(iso(year, month, 25), 'income', 'salary', 'Salary — City Library Service', 1745);
    if (rand() > 0.35) {
      add(iso(year, month, 6 + Math.floor(rand() * 18)), 'income', 'freelance', pick(rand, ['Logo refresh for a bakery', 'Weekend bookkeeping', 'Photo editing batch']), money(rand, 120, 340));
    }
    if (rand() > 0.6) {
      add(iso(year, month, 20), 'income', 'interest', 'Savings interest & a refund', money(rand, 8, 42));
    }

    // The fixed bills, paid on their usual days.
    for (const bill of RECURRING_BILLS) {
      add(iso(year, month, Math.min(bill.day, daysInMonth)), 'expense', bill.category, bill.payee, Math.round(bill.amount * jitter() * 100) / 100);
    }

    // Groceries: a big weekly shop and small top-ups.
    for (let day = 3; day <= daysInMonth; day += 7) {
      add(iso(year, month, day), 'expense', 'groceries', `Weekly shop — ${pick(rand, GROCERY_SHOPS)}`, money(rand, 88, 142));
    }
    for (let i = 0; i < 5; i += 1) {
      add(iso(year, month, 2 + Math.floor(rand() * (daysInMonth - 3))), 'expense', 'groceries', `Top-up — ${pick(rand, GROCERY_SHOPS)}`, money(rand, 9, 34));
    }

    // Getting around.
    add(iso(year, month, 4), 'expense', 'transport', 'Monthly transit pass', 86);
    for (let i = 0; i < 3; i += 1) {
      add(iso(year, month, 5 + Math.floor(rand() * (daysInMonth - 6))), 'expense', 'transport', pick(rand, ['Fuel — Station Road Garage', 'Taxi home from the station', 'Parking — Market Square']), money(rand, 12, 48));
    }

    // Eating out and coffee.
    for (let i = 0; i < 4; i += 1) {
      add(iso(year, month, 4 + Math.floor(rand() * (daysInMonth - 5))), 'expense', 'dining', `Dinner — ${pick(rand, DINING_PLACES)}`, money(rand, 28, 74));
    }
    for (let i = 0; i < 6; i += 1) {
      add(iso(year, month, 2 + Math.floor(rand() * (daysInMonth - 3))), 'expense', 'dining', `Coffee — ${pick(rand, COFFEE_PLACES)}`, money(rand, 4, 11));
    }

    // The rest of life.
    for (let i = 0; i < 3; i += 1) {
      add(iso(year, month, 6 + Math.floor(rand() * (daysInMonth - 7))), 'expense', 'shopping', pick(rand, SHOPS), money(rand, 24, 96));
    }
    for (let i = 0; i < 2; i += 1) {
      add(iso(year, month, 7 + Math.floor(rand() * (daysInMonth - 8))), 'expense', 'entertainment', pick(rand, FUN), money(rand, 14, 46));
    }
    for (let i = 0; i < 2; i += 1) {
      add(iso(year, month, 8 + Math.floor(rand() * (daysInMonth - 9))), 'expense', 'personal', pick(rand, PERSONAL), money(rand, 11, 44));
    }
    add(iso(year, month, 14), 'expense', 'health', pick(rand, ['Bloom Pharmacy — prescriptions', 'Dental check-up', 'Optician — new lenses']), money(rand, 18, 68));
    add(iso(year, month, 9), 'expense', 'subscriptions', 'Cloud storage & music', money(rand, 14, 24));
    if (rand() > 0.45) {
      add(iso(year, month, 16 + Math.floor(rand() * 10)), 'expense', 'travel', pick(rand, ['Train tickets — day in the city', 'Fuel & tolls — visiting family', 'Museum passes & picnic']), money(rand, 38, 130));
    }
    add(iso(year, month, 22), 'expense', 'other', pick(rand, ['Birthday gift for Mum', 'Charity collection', 'Replacement kettle']), money(rand, 15, 55));
  }

  // November is still being lived: trim anything after the 27th so the
  // current month reads as month-to-date, like a real ledger would.
  return txns
    .filter((t) => t.date <= '2026-11-27')
    .sort((a, b) => (a.date < b.date ? -1 : 1));
}
