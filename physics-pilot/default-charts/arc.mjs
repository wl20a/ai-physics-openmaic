// One-sided, frictionless semicircular rail translating on a horizontal surface.
export function makeArc({ m, M, g, R, vC }) {
  const k = m / (m + M);
  const drift = k * vC;
  const energy = (1 - k) * vC * vC / 2;
  const tol = 1e-9;
  function speed(angle) {
    const c = Math.cos(angle);
    return Math.sqrt(Math.max(0, 2 * (energy - g * R * (1 - c)) / (1 - k * c * c)));
  }
  function normal(angle) {
    const c = Math.cos(angle);
    return m * (1 - k) * (g * c + speed(angle) ** 2 / R) / (1 - k * c * c);
  }
  const turn = Math.acos(Math.max(-1, 1 - energy / (g * R)));
  let limit = turn;
  let end = turn === Math.PI ? 'top' : 'turn';
  if (normal(turn) < -tol) {
    let low = 0;
    let high = turn;
    for (let i = 0; i < 48; i++) {
      const midpoint = (low + high) / 2;
      if (normal(midpoint) < 0) high = midpoint;
      else low = midpoint;
    }
    limit = (low + high) / 2;
    end = 'detach';
  }
  return { k, drift, speed, normal, limit, end, topPressure: end === 'top' ? Math.max(0, normal(Math.PI)) : null };
}
