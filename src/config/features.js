// Feature switches. Flip a flag to true to bring the feature back.
export const FEATURES = {
  // Live chat (public widget, /live-chat, /dashboard/live-chat) and the
  // dashboard customer-message inbox. Live chat currently has no backend and
  // only syncs between tabs of the same browser, so it is switched off.
  messaging: false,
}

export function isFeatureEnabled(feature) {
  return !feature || FEATURES[feature] !== false
}
