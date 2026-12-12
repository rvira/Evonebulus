import { readBody, sendJson, methodNotAllowed } from '../lib/http.js';
import { withUser } from '../lib/api.js';
import { lookupBusiness } from '../lib/lookup.js';

export default withUser(async (req, res) => {
  if (req.method !== 'POST') return methodNotAllowed(res, ['POST']);
  const { name, city, url } = await readBody(req);
  if (!name || !city) return sendJson(res, 400, { error: 'Business name and city are required.' });
  sendJson(res, 200, await lookupBusiness({ name: String(name).slice(0, 100), city: String(city).slice(0, 60), url: url ? String(url).slice(0, 300) : '' }));
});
