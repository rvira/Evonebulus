import { readBody, sendJson, methodNotAllowed } from '../lib/http.js';
import { withUser } from '../lib/api.js';
import * as store from '../lib/store.js';

export function validateBusiness(b) {
  if (!b || typeof b !== 'object') return 'Missing business';
  if (!b.name || !String(b.name).trim()) return 'Business name is required';
  if (!b.city || !String(b.city).trim()) return 'City is required';
  if (!['retail', 'restaurant'].includes(b.type)) return 'Home Turf only supports retail stores and restaurants (including cafes).';
  return null;
}

export default withUser(async (req, res, username) => {
  if (req.method !== 'PUT' && req.method !== 'POST') return methodNotAllowed(res, ['PUT']);
  const b = await readBody(req);
  const err = validateBusiness(b);
  if (err) return sendJson(res, 400, { error: err });
  const pick = (k) => (b[k] == null ? '' : String(b[k]).slice(0, 300));
  const business = {
    name: pick('name').trim(), city: pick('city').trim(), type: b.type, category: pick('category'), address: pick('address'),
    rating: pick('rating'), source_url: pick('source_url'), website: pick('website'),
    chains: Array.isArray(b.chains_nearby) ? b.chains_nearby.slice(0, 5).map(String) : (Array.isArray(b.chains) ? b.chains.slice(0, 5).map(String) : []),
  };
  const user = (await store.get(`user:${username}`)) || { username };
  user.business = business;
  await store.set(`user:${username}`, user);
  sendJson(res, 200, { ok: true, business });
});
