// Feature switches. Flip a flag to true to bring the feature back.
export const FEATURES = {
  // Live chat: public widget + /live-chat (guests and signed-in readers/authors)
  // and /dashboard/live-chat (support inbox, staff-only groups, contact form).
  // Backed by the /chat API with socket.io realtime and a polling fallback.
  messaging: true,
}

export function isFeatureEnabled(feature) {
  return !feature || FEATURES[feature] !== false
}
