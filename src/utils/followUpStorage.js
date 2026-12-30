const SETTINGS_KEY = 'hosonta_followup_settings_v1';
const ASSIGNMENTS_KEY = 'hosonta_followup_assignments_v1';
const LOGS_KEY = 'hosonta_followup_logs_v1';

export const FOLLOWUP_OUTCOMES = [
  'Interested - Hot Lead',
  'Will Order Soon',
  'Callback Requested',
  'Placed Order',
  'Not Reachable',
  'Not Interested',
];

export const FOLLOWUP_CHANNELS = ['Phone Call', 'WhatsApp', 'SMS', 'Email'];

export function getTodayDateStr() {
  return new Date().toISOString().slice(0, 10);
}

const DEFAULT_SETTINGS = {
  dailyTarget: 10,
  assignedModeratorId: '',
  assignedModeratorName: '',
  updatedAt: '',
};

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      localStorage.setItem(key, JSON.stringify(fallback));
      return fallback;
    }
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota failure
  }
}

export function getFollowUpSettings() {
  const data = readJson(SETTINGS_KEY, DEFAULT_SETTINGS);
  return data && typeof data === 'object' ? { ...DEFAULT_SETTINGS, ...data } : DEFAULT_SETTINGS;
}

export function saveFollowUpSettings({
  dailyTarget,
  assignedModeratorId,
  assignedModeratorName,
}) {
  const next = {
    dailyTarget: Math.max(1, Number(dailyTarget) || 10),
    assignedModeratorId: assignedModeratorId || '',
    assignedModeratorName: assignedModeratorName || 'Moderator',
    updatedAt: new Date().toISOString(),
  };
  writeJson(SETTINGS_KEY, next);
  return next;
}

export function getFollowUpAssignments() {
  const data = readJson(ASSIGNMENTS_KEY, {});
  return data && typeof data === 'object' ? data : {};
}

export function assignUserFollowUp({
  userId,
  assignedToId,
  assignedToName,
  assignedToRole = 'moderator',
  status = 'Pending',
  nextFollowUpDate = '',
}) {
  if (!userId) return null;
  const all = getFollowUpAssignments();
  const prev = all[userId] || {};
  const record = {
    ...prev,
    userId,
    assignedToId: assignedToId || prev.assignedToId || '',
    assignedToName: assignedToName || prev.assignedToName || '',
    assignedToRole: assignedToRole || prev.assignedToRole || 'moderator',
    status: status || prev.status || 'Pending',
    assignedDate: getTodayDateStr(),
    nextFollowUpDate: nextFollowUpDate !== undefined ? nextFollowUpDate : prev.nextFollowUpDate || '',
    updatedAt: new Date().toISOString(),
  };
  const next = { ...all, [userId]: record };
  writeJson(ASSIGNMENTS_KEY, next);
  return record;
}

export function assignDailyFollowUpBatch({
  users = [],
  assignedToId,
  assignedToName,
  assignedToRole = 'moderator',
  dailyTarget = 10,
}) {
  if (!assignedToId || !users.length) return 0;
  const all = { ...getFollowUpAssignments() };
  const today = getTodayDateStr();
  const count = Math.max(1, Number(dailyTarget) || 10);

  // Prioritize readers/customers who have cart/wishlist or are not yet followed up today
  const candidates = users
    .filter((u) => u.role === 'user' || u.role === 'author')
    .sort((a, b) => {
      const aScore = (a.cartCount || 0) * 3 + (a.wishlistCount || 0) * 2 + (a.orderCount || 0);
      const bScore = (b.cartCount || 0) * 3 + (b.wishlistCount || 0) * 2 + (b.orderCount || 0);
      return bScore - aScore;
    });

  let assignedCount = 0;
  for (const user of candidates) {
    if (assignedCount >= count) break;
    const prev = all[user.id] || {};
    all[user.id] = {
      ...prev,
      userId: user.id,
      assignedToId,
      assignedToName,
      assignedToRole,
      status: prev.status && prev.status !== 'Placed Order' ? prev.status : 'Pending',
      assignedDate: today,
      updatedAt: new Date().toISOString(),
    };
    assignedCount += 1;
  }

  writeJson(ASSIGNMENTS_KEY, all);
  saveFollowUpSettings({
    dailyTarget: count,
    assignedModeratorId: assignedToId,
    assignedModeratorName: assignedToName,
  });
  return assignedCount;
}

export function getFollowUpLogs() {
  const list = readJson(LOGS_KEY, []);
  if (!Array.isArray(list)) return [];
  return [...list].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

export function getUserFollowUpLogs(userId) {
  return getFollowUpLogs().filter((log) => String(log.userId) === String(userId));
}

export function addFollowUpLog({
  userId,
  userName,
  userPhone = '',
  followedById,
  followedByName,
  followedByRole = 'moderator',
  channel = 'Phone Call',
  outcome = 'Interested - Hot Lead',
  retargetBooks = '',
  note = '',
  nextFollowUpDate = '',
}) {
  if (!userId) return null;
  const existing = getFollowUpLogs();
  const log = {
    id: `FU-${1001 + existing.length}`,
    userId,
    userName: userName || 'Customer',
    userPhone,
    followedById: followedById || 'staff',
    followedByName: followedByName || 'Staff',
    followedByRole,
    channel,
    outcome,
    retargetBooks: String(retargetBooks || '').trim(),
    note: String(note || '').trim(),
    nextFollowUpDate: nextFollowUpDate || '',
    createdAt: new Date().toISOString(),
  };

  writeJson(LOGS_KEY, [log, ...existing]);

  // Also update user's assignment status & last handler cleanly
  assignUserFollowUp({
    userId,
    assignedToId: followedById,
    assignedToName: followedByName,
    assignedToRole: followedByRole,
    status: outcome,
    nextFollowUpDate,
  });

  return log;
}

export function getTodayFollowUpStats(moderatorId = '') {
  const today = getTodayDateStr();
  const logs = getFollowUpLogs();
  const todayLogs = logs.filter((l) => (l.createdAt || '').slice(0, 10) === today);
  const forModToday = moderatorId
    ? todayLogs.filter((l) => String(l.followedById) === String(moderatorId))
    : todayLogs;
  const uniqueUsersToday = new Set(forModToday.map((l) => String(l.userId))).size;
  return {
    totalCallsToday: forModToday.length,
    uniqueUsersToday,
    allLogsCount: logs.length,
  };
}

export function getUserWishlistIds(user) {
  try {
    const stored = localStorage.getItem(`hosonta_wishlist_${user.id}`);
    if (stored) {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore invalid json
  }
  return user.wishlist || [];
}

export function getUserCartItems(user) {
  try {
    const stored = localStorage.getItem(`hosonta_cart_${user.id}`);
    if (stored) {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore invalid json
  }
  return user.cart || [];
}
