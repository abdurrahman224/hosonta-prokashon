const STORAGE_KEY = 'hoshonto_payment_requests';

export const MIN_WITHDRAWAL = 500;
export const PAYMENT_METHODS = ['bKash', 'Nagad', 'Rocket', 'Bank transfer'];

function readAll() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeAll(list) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Storage unavailable
  }
}

export function getAllPaymentRequests() {
  return readAll();
}

export function getPaymentRequests(userId) {
  return readAll().filter(request => String(request.userId) === String(userId));
}

export function addPaymentRequest({ userId, authorName, authorEmail, amount, method, account, note }) {
  const all = readAll();
  const request = {
    id: `PR-${1001 + all.length}`,
    userId,
    authorName: authorName || 'Author',
    authorEmail: authorEmail || '',
    amount: Number(amount),
    method,
    account,
    note,
    requestedAt: new Date().toISOString(),
    status: 'Pending',
  };
  writeAll([request, ...all]);
  return request;
}

export function addDirectAuthorPayment({ userId, authorName, authorEmail, amount, method, account, note }) {
  const all = readAll();
  const nowIso = new Date().toISOString();
  const payment = {
    id: `PR-${1001 + all.length}`,
    userId,
    authorName: authorName || 'Author',
    authorEmail: authorEmail || '',
    amount: Number(amount),
    method: method || 'Cash',
    account: account || 'Direct Payout',
    adminNote: note || 'Direct royalty payment',
    requestedAt: nowIso,
    reviewedAt: nowIso,
    status: 'Paid',
  };
  writeAll([payment, ...all]);
  return payment;
}

export function updatePaymentRequestStatus(id, status, adminNote = '') {
  const all = readAll();
  const updated = all.map(request =>
    request.id === id
      ? {
          ...request,
          status,
          adminNote: adminNote || request.adminNote,
          reviewedAt: new Date().toISOString(),
        }
      : request,
  );
  writeAll(updated);
  return updated;
}

export function cancelPaymentRequest(id) {
  writeAll(
    readAll().map(request =>
      request.id === id && request.status === 'Pending'
        ? { ...request, status: 'Cancelled' }
        : request,
    ),
  );
}

// Money already requested, approved or paid out; no longer in the balance.
export function getCommittedAmount(requests) {
  return requests
    .filter(request => ['Pending', 'Approved', 'Paid'].includes(request.status))
    .reduce((sum, request) => sum + Number(request.amount || 0), 0);
}
