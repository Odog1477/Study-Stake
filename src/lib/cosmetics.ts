// How each cosmetic looks. Names and prices live in the database
// (cosmetics_catalog); the colours are a client-side concern.

const ROOMS: Record<string, [string, string]> = {
  library: ['#8a6a4a', '#5b4330'],
  night: ['#1b2550', '#0a0e24'],
  cabin: ['#2f4a37', '#1b2d20'],
  arcade: ['#3a1458', '#13062a'],
};

const OUTFITS: Record<string, string> = {
  hoodie: '#e08a2c',
  beanie: '#2f8f6b',
  wizard: '#6a4fd9',
  astro: '#d8d8e0',
};

export const roomGradient = (id: string) => {
  const [a, b] = ROOMS[id] ?? ROOMS.library;
  return `linear-gradient(160deg, ${a}, ${b})`;
};

export const outfitColor = (id: string) => OUTFITS[id] ?? OUTFITS.hoodie;
