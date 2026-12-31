// Total Cost (টোটাল কস্ট) Persistence & Mock API Service Layer
// Mimics relational database tables & REST APIs with full localStorage persistence

const BOOK_COSTS_KEY = 'hosonta_book_costs';
const AUTHOR_COMMISSIONS_KEY = 'hosonta_author_commissions';
const EMPLOYEE_EXPENSES_KEY = 'hosonta_employee_expenses';
const MARKETING_COSTS_KEY = 'hosonta_marketing_costs';

export const COST_TYPES = [
  'Binding',
  'Design',
  'Editing',
  'Printing',
  'Paper',
  'Transport',
  'Other',
  'Full Cost',
];

export const PAYMENT_METHODS = ['Cash', 'Bank', 'bKash', 'Nagad'];

export const EXPENSE_TYPES = ['Salary', 'Bonus', 'Transport', 'Other'];

export const MARKETING_CHANNELS = [
  'Facebook Ads',
  'Google Ads',
  'Influencer',
  'Offline',
  'Other',
];

// Storage Helpers
function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      localStorage.setItem(key, JSON.stringify(fallback));
      return fallback;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch {
    // Storage quota or private mode
  }
}

// ---------------- Table 1: Book Production Costs ----------------
export function getBookCosts(monthStr) {
  const all = readStorage(BOOK_COSTS_KEY, []);
  if (!monthStr) return all;
  return all.filter(item => (item.date || '').slice(0, 7) === monthStr);
}

export function addBookCost({
  bookId,
  bookName,
  costType,
  amount,
  dueAmount = 0,
  payeeName = '',
  expenseProfileId = '',
  method = 'Cash',
  date,
  note,
}) {
  const all = readStorage(BOOK_COSTS_KEY, []);
  const newRecord = {
    id: `BC-${Date.now().toString().slice(-4)}`,
    bookId: Number(bookId) || bookId,
    bookName: bookName || 'বই',
    costType: costType || 'Binding',
    amount: Number(amount) || 0,
    dueAmount: Math.max(0, Number(dueAmount) || 0),
    payeeName: payeeName || '',
    expenseProfileId: expenseProfileId || '',
    method: method || 'Cash',
    date: date || new Date().toISOString().slice(0, 10),
    note: note || '',
  };
  const updated = [newRecord, ...all];
  writeStorage(BOOK_COSTS_KEY, updated);
  return newRecord;
}

export function updateBookCost(id, data) {
  const all = readStorage(BOOK_COSTS_KEY, []);
  const updated = all.map(item =>
    item.id === id ? { ...item, ...data, amount: Number(data.amount || item.amount) } : item,
  );
  writeStorage(BOOK_COSTS_KEY, updated);
  return updated.find(item => item.id === id);
}

export function deleteBookCost(id) {
  const all = readStorage(BOOK_COSTS_KEY, []);
  const updated = all.filter(item => item.id !== id);
  writeStorage(BOOK_COSTS_KEY, updated);
}

// ---------------- Table 2: Author Commissions ----------------
export function getAuthorCommissions(monthStr) {
  const all = readStorage(AUTHOR_COMMISSIONS_KEY, []);
  if (!monthStr) return all;
  return all.filter(item => (item.date || '').slice(0, 7) === monthStr);
}

export function addAuthorCommission({
  authorId,
  authorName,
  bookId,
  bookName,
  amount,
  date,
  method,
  note,
}) {
  const all = readStorage(AUTHOR_COMMISSIONS_KEY, []);
  const newRecord = {
    id: `AC-${Date.now().toString().slice(-4)}`,
    authorId: String(authorId),
    authorName: authorName || 'লেখক',
    bookId: Number(bookId) || bookId,
    bookName: bookName || '',
    amount: Number(amount) || 0,
    date: date || new Date().toISOString().slice(0, 10),
    method: method || 'bKash',
    note: note || '',
  };
  const updated = [newRecord, ...all];
  writeStorage(AUTHOR_COMMISSIONS_KEY, updated);
  return newRecord;
}

export function updateAuthorCommission(id, data) {
  const all = readStorage(AUTHOR_COMMISSIONS_KEY, []);
  const updated = all.map(item =>
    item.id === id ? { ...item, ...data, amount: Number(data.amount || item.amount) } : item,
  );
  writeStorage(AUTHOR_COMMISSIONS_KEY, updated);
  return updated.find(item => item.id === id);
}

export function deleteAuthorCommission(id) {
  const all = readStorage(AUTHOR_COMMISSIONS_KEY, []);
  const updated = all.filter(item => item.id !== id);
  writeStorage(AUTHOR_COMMISSIONS_KEY, updated);
}

// ---------------- Table 3: Employee Expenses ----------------
export function getEmployeeExpenses(monthStr) {
  const all = readStorage(EMPLOYEE_EXPENSES_KEY, []);
  if (!monthStr) return all;
  return all.filter(item => (item.date || '').slice(0, 7) === monthStr);
}

export function addEmployeeExpense({
  employeeId,
  employeeName,
  expenseType,
  amount,
  dueAmount = 0,
  expenseProfileId = '',
  date,
  note,
}) {
  const all = readStorage(EMPLOYEE_EXPENSES_KEY, []);
  const newRecord = {
    id: `EE-${Date.now().toString().slice(-4)}`,
    employeeId: employeeId || 'custom',
    employeeName: employeeName || 'কর্মচারী',
    expenseType: expenseType || 'Salary',
    amount: Number(amount) || 0,
    dueAmount: Math.max(0, Number(dueAmount) || 0),
    expenseProfileId: expenseProfileId || '',
    date: date || new Date().toISOString().slice(0, 10),
    note: note || '',
  };
  const updated = [newRecord, ...all];
  writeStorage(EMPLOYEE_EXPENSES_KEY, updated);
  return newRecord;
}

export function updateEmployeeExpense(id, data) {
  const all = readStorage(EMPLOYEE_EXPENSES_KEY, []);
  const updated = all.map(item =>
    item.id === id ? { ...item, ...data, amount: Number(data.amount || item.amount) } : item,
  );
  writeStorage(EMPLOYEE_EXPENSES_KEY, updated);
  return updated.find(item => item.id === id);
}

export function deleteEmployeeExpense(id) {
  const all = readStorage(EMPLOYEE_EXPENSES_KEY, []);
  const updated = all.filter(item => item.id !== id);
  writeStorage(EMPLOYEE_EXPENSES_KEY, updated);
}

// ---------------- Table 4: Marketing Costs ----------------
export function getMarketingCosts(monthStr) {
  const all = readStorage(MARKETING_COSTS_KEY, []);
  if (!monthStr) return all;
  return all.filter(item => (item.date || '').slice(0, 7) === monthStr);
}

export function addMarketingCost({
  channel,
  bookId,
  bookName,
  amount,
  dueAmount = 0,
  expenseProfileId = '',
  date,
  note,
}) {
  const all = readStorage(MARKETING_COSTS_KEY, []);
  const newRecord = {
    id: `MC-${Date.now().toString().slice(-4)}`,
    channel: channel || 'Facebook Ads',
    bookId: bookId || '',
    bookName: bookName || 'সার্বিক প্রচার',
    amount: Number(amount) || 0,
    dueAmount: Math.max(0, Number(dueAmount) || 0),
    expenseProfileId: expenseProfileId || '',
    date: date || new Date().toISOString().slice(0, 10),
    note: note || '',
  };
  const updated = [newRecord, ...all];
  writeStorage(MARKETING_COSTS_KEY, updated);
  return newRecord;
}

export function updateMarketingCost(id, data) {
  const all = readStorage(MARKETING_COSTS_KEY, []);
  const updated = all.map(item =>
    item.id === id ? { ...item, ...data, amount: Number(data.amount || item.amount) } : item,
  );
  writeStorage(MARKETING_COSTS_KEY, updated);
  return updated.find(item => item.id === id);
}

export function deleteMarketingCost(id) {
  const all = readStorage(MARKETING_COSTS_KEY, []);
  const updated = all.filter(item => item.id !== id);
  writeStorage(MARKETING_COSTS_KEY, updated);
}

// ---------------- Summary Calculations & Previous Month Comparison ----------------
export function getPreviousMonthStr(currentMonthStr) {
  const [year, month] = currentMonthStr.split('-').map(Number);
  const prevDate = new Date(year, month - 2, 1);
  const prevYear = prevDate.getFullYear();
  const prevMonth = String(prevDate.getMonth() + 1).padStart(2, '0');
  return `${prevYear}-${prevMonth}`;
}

export function getMonthlyCostSummary(monthStr) {
  // Current Month
  const currentBooks = getBookCosts(monthStr);
  const currentCommissions = getAuthorCommissions(monthStr);
  const currentEmployees = getEmployeeExpenses(monthStr);
  const currentMarketing = getMarketingCosts(monthStr);

  const bookCostTotal = currentBooks.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const authorCommissionTotal = currentCommissions.reduce(
    (sum, item) => sum + Number(item.amount || 0),
    0,
  );
  const employeeExpenseTotal = currentEmployees.reduce(
    (sum, item) => sum + Number(item.amount || 0),
    0,
  );
  const marketingCostTotal = currentMarketing.reduce(
    (sum, item) => sum + Number(item.amount || 0),
    0,
  );
  const grandTotal =
    bookCostTotal + authorCommissionTotal + employeeExpenseTotal + marketingCostTotal;

  // Previous Month
  const prevMonthStr = getPreviousMonthStr(monthStr);
  const prevBooks = getBookCosts(prevMonthStr);
  const prevCommissions = getAuthorCommissions(prevMonthStr);
  const prevEmployees = getEmployeeExpenses(prevMonthStr);
  const prevMarketing = getMarketingCosts(prevMonthStr);

  const prevGrandTotal =
    prevBooks.reduce((sum, item) => sum + Number(item.amount || 0), 0) +
    prevCommissions.reduce((sum, item) => sum + Number(item.amount || 0), 0) +
    prevEmployees.reduce((sum, item) => sum + Number(item.amount || 0), 0) +
    prevMarketing.reduce((sum, item) => sum + Number(item.amount || 0), 0);

  // Growth percentage
  let percentageChange = 0;
  if (prevGrandTotal > 0) {
    percentageChange = Math.round(((grandTotal - prevGrandTotal) / prevGrandTotal) * 100);
  } else if (grandTotal > 0) {
    percentageChange = 100;
  }

  return {
    monthStr,
    prevMonthStr,
    bookCostTotal,
    authorCommissionTotal,
    employeeExpenseTotal,
    marketingCostTotal,
    grandTotal,
    prevGrandTotal,
    percentageChange,
    bookCount: currentBooks.length,
    commissionCount: currentCommissions.length,
    employeeCount: currentEmployees.length,
    marketingCount: currentMarketing.length,
  };
}

// ---------------- Export Monthly Report to CSV ----------------
export function exportMonthlyReportCsv(monthStr) {
  const summary = getMonthlyCostSummary(monthStr);
  const books = getBookCosts(monthStr);
  const commissions = getAuthorCommissions(monthStr);
  const employees = getEmployeeExpenses(monthStr);
  const marketing = getMarketingCosts(monthStr);

  let csv = '\uFEFF'; // UTF-8 BOM for Excel Bengali character rendering

  csv += `Hosonta Prokashon - Monthly Cost Report (${monthStr})\n`;
  csv += `Generated At,${new Date().toLocaleString('bn-BD')}\n\n`;

  // Summary section
  csv += 'COST SUMMARY (টোটাল কস্ট সামারি)\n';
  csv += `Total Book Production Cost (মোট বই প্রকাশনা খরচ),৳${summary.bookCostTotal}\n`;
  csv += `Total Author Commission Paid (মোট লেখক কমিশন),৳${summary.authorCommissionTotal}\n`;
  csv += `Total Employee Expense (মোট কর্মচারী খরচ),৳${summary.employeeExpenseTotal}\n`;
  csv += `Total Marketing Cost (মোট মার্কেটিং খরচ),৳${summary.marketingCostTotal}\n`;
  csv += `GRAND TOTAL COST (সর্বমোট খরচ),৳${summary.grandTotal}\n`;
  csv += `Previous Month (${summary.prevMonthStr}),৳${summary.prevGrandTotal}\n`;
  csv += `Monthly Change (মাসিক পরিবর্তন),${summary.percentageChange > 0 ? '+' : ''}${summary.percentageChange}%\n\n`;

  // 1. Book Costs
  csv += 'TABLE 1: BOOK PRODUCTION COSTS (বইয়ের খরচ)\n';
  csv += 'ID,Book Name,Cost Type,Amount (৳),Date,Note\n';
  books.forEach(b => {
    csv += `"${b.id}","${b.bookName}","${b.costType}","${b.amount}","${b.date}","${b.note || ''}"\n`;
  });
  csv += '\n';

  // 2. Author Commissions
  csv += 'TABLE 2: AUTHOR COMMISSIONS (লেখক কমিশন)\n';
  csv += 'ID,Author,Book,Amount (৳),Date,Payment Method,Note\n';
  commissions.forEach(c => {
    csv += `"${c.id}","${c.authorName}","${c.bookName || ''}","${c.amount}","${c.date}","${c.method}","${c.note || ''}"\n`;
  });
  csv += '\n';

  // 3. Employee Expenses
  csv += 'TABLE 3: EMPLOYEE EXPENSES (কর্মচারী খরচ)\n';
  csv += 'ID,Employee,Expense Type,Amount (৳),Date,Note\n';
  employees.forEach(e => {
    csv += `"${e.id}","${e.employeeName}","${e.expenseType}","${e.amount}","${e.date}","${e.note || ''}"\n`;
  });
  csv += '\n';

  // 4. Marketing Costs
  csv += 'TABLE 4: MARKETING COSTS (মার্কেটিং খরচ)\n';
  csv += 'ID,Channel,Related Book,Amount (৳),Date,Note\n';
  marketing.forEach(m => {
    csv += `"${m.id}","${m.channel}","${m.bookName || ''}","${m.amount}","${m.date}","${m.note || ''}"\n`;
  });

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `Hosonta_Total_Cost_${monthStr}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
