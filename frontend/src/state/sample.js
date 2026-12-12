// Layout fixture for /turf/?sample. Clearly labeled as sample data in the UI, never served
// as real intel. Real demo data comes from data/seed-*.json through the API.
const day = (d) => new Date(Date.now() - d * 86400000).toISOString();

const ev = (id, type, direction, magnitude, headline, d, extra = {}) => ({
  id, type, direction, magnitude, headline, confidence: 'med', published: day(d), created_at: day(d),
  what_happened: 'Sample event used to preview the 3D layout. Generate your intel for real, cited events.',
  rationale: 'Sample rationale.', actions: [
    { text: 'Sample action one', effort: 'low', impact: 'high' },
    { text: 'Sample action two', effort: 'med', impact: 'med' },
  ], outcome: 'Sample outcome line.', sources: [], is_new: d < 1, ...extra,
});

export const SAMPLE = {
  me: { username: 'sample', business: { name: 'Sample Cafe', city: 'Tustin', type: 'restaurant', category: 'coffee' } },
  health: {
    status: 'stable', qualifier: 'under some pressure',
    summary: 'Sample summary. This preview shows how health, threats and opportunities sit on the map.',
    top_action: { text: 'Sample top action', change_id: 's2' },
    counts: { high_threats: 2, high_opps: 1, total: 11 }, sources: [], updated_at: day(0.01),
  },
  lastRefreshAt: day(0.01),
  changes: [
    ev('s1', 'competitor_opening', 'threat', 'high', 'Sample: chain store opening nearby', 0.2),
    ev('s2', 'local_event', 'opportunity', 'high', 'Sample: holiday market next weekend', 1),
    ev('s3', 'chain_move', 'threat', 'high', 'Sample: chain adds afternoon discount', 2),
    ev('s4', 'regulation', 'threat', 'medium', 'Sample: minimum wage rises Jan 1', 4),
    ev('s5', 'local_buzz', 'opportunity', 'medium', 'Sample: neighbors ask for quiet study cafes', 3),
    ev('s6', 'program', 'opportunity', 'low', 'Sample: free marketing workshop', 6),
    ev('s7', 'review_shift', 'opportunity', 'medium', 'Sample: reviews mention friendly staff', 5),
    ev('s8', 'competitor_closing', 'opportunity', 'medium', 'Sample: rival location closes', 8),
    ev('s9', 'local_buzz', 'threat', 'low', 'Sample: parking complaints on the block', 9),
    ev('s10', 'program', 'opportunity', 'low', 'Sample: facade grant applications open', 11),
    ev('s11', 'chain_move', 'threat', 'low', 'Sample: chain loyalty app update', 12),
  ],
};
