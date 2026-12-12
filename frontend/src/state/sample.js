// Preview data for /turf/?sample: the real seed data for user "demo" (data/seed-*.json),
// shaped like the /api/me, /api/health and /api/changes responses. The UI shows a notice
// that this is a preview.
import store from '../../../data/seed-store.json';
import allChanges from '../../../data/seed-changes.json';

const user = store['user:demo'];
const day = 86400000;

export const SAMPLE = {
  me: user,
  health: store['health:demo'],
  lastRefreshAt: store['health:demo'].updated_at,
  changes: allChanges
    .filter((c) => c.username === user.username)
    .map((c) => ({ ...c, is_new: Date.now() - Date.parse(c.created_at) < day })),
};
