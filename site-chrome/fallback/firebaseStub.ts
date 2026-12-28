// Stands in for services/firebase.ts while the static fallback is rendered in Node: the fallback is the
// signed-out, not-yet-loaded state, so it must never initialise Firebase or reach the network.
export const isFirebaseConfigured = false;
export const auth = null;
export const db = null;
export const storage = null;
export default null;
