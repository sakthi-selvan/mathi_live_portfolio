// Moon phase for a given moment, from the Sun-Moon elongation (Meeus, main terms).
const R = Math.PI / 180;
export function moonAt(date) {
  const d = date.getTime() / 86400000 + 2440587.5 - 2451545;
  const D = 297.8502 + 12.19074912 * d;
  const M = (357.5291 + 0.98560028 * d) * R;
  const P = (134.9634 + 13.06499295 * d) * R;
  const Dr = D * R;
  let e = D + 6.289 * Math.sin(P) - 2.1 * Math.sin(M) + 1.274 * Math.sin(2 * Dr - P)
    + 0.658 * Math.sin(2 * Dr) + 0.214 * Math.sin(2 * P) + 0.11 * Math.sin(Dr);
  e = ((e % 360) + 360) % 360;
  return { phase: e / 360, lit: Math.round((1 - Math.cos(e * R)) * 50), angle: e };
}

// 7 pm India time on a yyyy-mm-dd date.
export const eventEvening = iso => new Date(iso + 'T19:00:00+05:30');

export function describe(m) {
  if (Math.abs(m.angle - 180) < 8) return 'Pournami: a full moon, or within hours of it.';
  if (m.angle < 8 || m.angle > 352) return 'Amavasai: no moon in the sky, so the stage gets all the light.';
  return m.angle < 180
    ? `Valarpirai, the growing moon, ${m.lit}% lit. Many families choose this half for weddings.`
    : `Theipirai, the waning moon, ${m.lit}% lit.`;
}
