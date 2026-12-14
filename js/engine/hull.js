// Rough outer shape of whatever is on stage: for each height band, how far it reaches from the vertical axis.
// The camera uses it to keep the whole subject in frame while it grows and spins.
export const BANDS = 6;

export class Hull {
  constructor(cap = 16384) {
    this.pts = new Float32Array(cap * 3);
    this.n = 0;
    this.band = new Float32Array(BANDS);
    this.reset();
  }

  reset() { this.n = 0; this.y0 = Infinity; this.y1 = -Infinity; this.ok = false; }

  // a point at (x, y, z) with a margin m around it
  add(x, y, z, m) {
    if (y - m < this.y0) this.y0 = y - m;
    if (y + m > this.y1) this.y1 = y + m;
    if (this.n + 3 > this.pts.length) return;
    this.pts[this.n++] = y; this.pts[this.n++] = Math.hypot(x, z) + m; this.pts[this.n++] = m;
  }

  finish() {
    this.ok = this.y1 > this.y0;
    this.band.fill(0);
    if (!this.ok) return;
    const p = this.pts, k = BANDS / (this.y1 - this.y0);
    for (let i = 0; i < this.n; i += 3) {
      const lo = Math.max(0, Math.floor((p[i] - p[i + 2] - this.y0) * k));
      const hi = Math.min(BANDS - 1, Math.floor((p[i] + p[i + 2] - this.y0) * k));
      for (let j = lo; j <= hi; j++) if (p[i + 1] > this.band[j]) this.band[j] = p[i + 1];
    }
  }
}
