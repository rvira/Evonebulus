import { startStream, methodNotAllowed } from '../../lib/http.js';
import { withUser } from '../../lib/api.js';
import { refreshKB } from '../../lib/refresh.js';

// Manual KB refresh for the demo (logged-in users). Skips the per-business pass to save credits.
export default withUser(async (req, res) => {
  if (req.method !== 'POST') return methodNotAllowed(res, ['POST']);
  const { emit, end } = startStream(res);
  try { emit({ type: 'result', report: await refreshKB({ onEvent: emit, perBusiness: false }) }); }
  catch (e) { emit({ type: 'error', message: e.message }); }
  end();
});
