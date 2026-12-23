// A battle with nothing on the map: no troops, and no guns, walls or posts in the bases.
export const bare = s => { s.units.length = s.works.length = 0; for (const b of s.bases) b.posts = []; s.map.works([]); s.index(); return s; };
