// Sem Lunch Flow vrátí uživatele po připojení banky. Jen přesměrujeme zpět do appky,
// výsledek si appka ověří přes lunchflow-sync (na návrat se nespoléháme).
Deno.serve(() =>
  new Response(null, {
    status: 302,
    headers: { Location: 'moneybuddy://bank-connect?status=done', 'Cache-Control': 'no-store' },
  })
);
