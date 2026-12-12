// Shared color tokens for the 2D overlay (mirrored in index.css @theme) and the 3D scene.
// Emissive values above 1.0 are intentional: with toneMapped={false} only these cross the
// Bloom luminance threshold, so the glow stays on the event pins and the chrome stays quiet.
export const PALETTE = {
  bg: '#07080d',
  ground: '#0b0d14',
  road: '#141824',
  building: '#1d2230',
  shop: '#1f2430',
  streetlight: '#e8a33d',
  threat: '#e5484d',
  opportunity: '#4cc38a',
};

export const STATUS_COLORS = {
  strong: '#4cc38a',
  stable: '#6ea8fe',
  under_pressure: '#e8a33d',
  at_risk: '#e5484d',
};

export const STATUS_LABELS = {
  strong: 'Strong',
  stable: 'Stable',
  under_pressure: 'Under pressure',
  at_risk: 'At risk',
};

export const TYPE_LABELS = {
  competitor_opening: 'Competitor opening',
  competitor_closing: 'Competitor closing',
  chain_move: 'Chain move',
  local_event: 'Local event',
  program: 'Program or grant',
  regulation: 'Regulation',
  local_buzz: 'Local buzz',
  review_shift: 'Review shift',
};

export const MAG_LABELS = { high: 'High', medium: 'Med', low: 'Low' };
