export function formatClientName(client, fallback = 'Client') {
  if (!client) return fallback;

  const fullName = [client.nom, client.prenom].filter(Boolean).join(' ').trim();
  return fullName || fallback;
}
