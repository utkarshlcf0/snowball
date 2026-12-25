export function attemptDate(attemptedAt: string, full = false) {
  return new Date(attemptedAt).toLocaleDateString("en-GB", {
    timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: full ? "numeric" : undefined,
  });
}
