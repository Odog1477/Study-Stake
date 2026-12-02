// How each cosmetic looks. Names and prices live in the database
// (cosmetics_catalog); colours are a client-side concern. Rooms are palette
// variants of the Evergreen Library scene.

export interface RoomPalette {
  wall: string;
  wallDark: string;
  trim: string;
  floor: string;
  rug: string;
  sky: string;
  hills: string;
  wood: string;
  woodDark: string;
  leaf: string;
}

const ROOMS: Record<string, RoomPalette> = {
  library: {
    wall: '#1F3529', wallDark: '#182A20', trim: '#4E6B57', floor: '#2C1F16', rug: '#5A2F2A',
    sky: '#16233A', hills: '#0F1A26', wood: '#5A3E2B', woodDark: '#3A281C', leaf: '#5F8461',
  },
  night: {
    wall: '#1B2433', wallDark: '#151C28', trim: '#3E4E66', floor: '#231B16', rug: '#2F3B52',
    sky: '#0A1124', hills: '#070C19', wood: '#4A3A2E', woodDark: '#30251D', leaf: '#4F7362',
  },
  cabin: {
    wall: '#3A2A1E', wallDark: '#2E2118', trim: '#6B5038', floor: '#24190F', rug: '#4C5A3A',
    sky: '#2B3A2E', hills: '#1C2A1F', wood: '#6B4A31', woodDark: '#43301F', leaf: '#6B8A55',
  },
  arcade: {
    wall: '#2A2233', wallDark: '#221B2A', trim: '#4F4363', floor: '#1F1820', rug: '#4A3150',
    sky: '#1C1530', hills: '#120E20', wood: '#4E3A40', woodDark: '#33262B', leaf: '#5E7A6A',
  },
};

const OUTFITS: Record<string, string> = {
  hoodie: '#A9824A',
  beanie: '#6E8A68',
  wizard: '#5D5477',
  astro: '#CFCBC2',
};

export const roomPalette = (id: string) => ROOMS[id] ?? ROOMS.library;
export const outfitColor = (id: string) => OUTFITS[id] ?? OUTFITS.hoodie;
