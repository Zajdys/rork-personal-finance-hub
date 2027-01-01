export function redirectSystemPath({
  path,
  initial,
}: { path: string; initial: boolean }) {
  // Návrat z připojení banky (Lunch Flow): moneybuddy://bank-connect?status=done|expired
  try {
    const clean = path.replace(/^[a-z]+:\/\//i, '/').replace(/^\/+/, '/');
    if (clean.startsWith('/bank-connect')) return clean;
  } catch {
    // ignore
  }
  return '/';
}
