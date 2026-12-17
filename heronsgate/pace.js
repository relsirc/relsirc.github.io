// How sharp the picture can be without missing frames. Nobody can ask a phone how
// much it has to spare, so it is found by trying: drop at once when frames run
// late, climb a step when they have been on time for a while, and if a climb did
// not hold, stay under that level and wait twice as long before trying it again.
// budget: ms a frame may take. top, low, start: drawn pixels per CSS pixel.
export function makePace({ budget, top, low, start, span = 1500 }) {
  let now = start, sum = 0, n = 0, clock = 0, wait = 5000, next = wait, rose = -1e9, lid = top;
  return {
    get now() { return now; },
    // Feed it the time since the last frame. Returns the new sharpness when it should change, otherwise 0.
    feed(ms) {
      clock += ms; sum += ms; n++; if (sum < span || n < 12) return 0; const mean = sum / n; sum = n = 0;
      if (mean > budget * 1.22 && now > low) { if (clock - rose < 12000) { wait = Math.min(wait * 2, 160000); lid = now * 0.94; } next = clock + wait; return (now = Math.max(low, now * Math.min(0.93, Math.max(0.65, Math.sqrt(budget / mean))))); }
      if (mean < budget * 1.12 && clock > next) { if (now >= lid * 0.99) { lid = Math.min(top, lid * 1.1); next = clock + wait * 2; return 0; } /* good here: leave it a long while */ rose = clock; next = clock + Math.min(wait, 6000); return (now = Math.min(lid, now * 1.14)); }
      return 0;
    },
  };
}
