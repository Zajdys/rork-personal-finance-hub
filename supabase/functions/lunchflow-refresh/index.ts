// Sem Lunch Flow pošle uživatele, když odkaz na připojení vypršel nebo už byl použitý.
Deno.serve(() =>
  new Response(null, {
    status: 302,
    headers: { Location: 'moneybuddy://bank-connect?status=expired', 'Cache-Control': 'no-store' },
  })
);
