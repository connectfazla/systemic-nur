export function nextSession(now = new Date()) {
  // Sessions begin at 21:30 in Dhaka, which observes UTC+6 year-round.
  for (let offset = 0; offset < 3; offset++) {
    const first = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offset, 1, 15, 30),
    );
    const wed = 1 + ((3 - first.getUTCDay() + 7) % 7);
    for (const day of [wed, wed + 14]) {
      const start = new Date(
        Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), day, 15, 30),
      );
      if (start > now) return start;
    }
  }
  throw new RangeError("Invalid session date");
}
