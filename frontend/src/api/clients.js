import apiClient from "./client";

const wrapOne = async (promise) => {
  const res = await promise;
  return { data: { data: res?.data || res } };
};

const wrapList = async (promise) => {
  const res = await promise;
  return { data: res?.data || res };
};

const clientsApi = {
  // Récupérer tous les clients (avec pagination/filtres)
  getAll: (params = {}) =>
    wrapList(apiClient.invoke("get_clients", { params })),

  // Récupérer un client par son ID
  getById: (id) =>
    wrapOne(apiClient.invoke("get_client_by_id", { id: Number(id) })),

  // Statistiques du client (CA, factures, impayés...)
  getStats: (id) =>
    wrapOne(apiClient.invoke("get_client_stats", { id: Number(id) })),

  // Historique des transactions du client
  getTransactions: (id) =>
    wrapOne(apiClient.invoke("get_client_transactions", { id: Number(id) })),

  // Notes du client
  getNotes: (id) =>
    wrapOne(apiClient.invoke("get_client_notes", { id: Number(id) })),

  // Création d'un client
  create: (data) =>
    wrapOne(apiClient.invoke("create_client", { data })),

  createForce: (data) =>
    wrapOne(apiClient.invoke("create_client", { data })),

  // Mise à jour des informations d'un client
  update: (id, data) =>
    wrapOne(apiClient.invoke("update_client", { id: Number(id), data })),

  // Désactivation (Soft Delete : passe le statut 'actif' à 0)
  delete: (id) =>
    wrapOne(apiClient.invoke("delete_client", { id: Number(id) })),

  // Réactivation du client
  activate: (id) =>
    wrapOne(apiClient.invoke("activate_client", { id: Number(id) })),

  // SUPPRESSION DÉFINITIVE (Hard Delete : DELETE FROM clients)
  remove: (id) =>
  wrapOne(apiClient.invoke("remove_client", { id: Number(id) })),

  // Vérification des doublons (ICE, Téléphone...)
  checkDuplicates: (data) =>
    wrapOne(apiClient.invoke("check_client_duplicates", { data })),

  // Ajouter une note textuelle sur le profil client
  addNote: (clientId, contenu) =>
    wrapOne(
      apiClient.invoke("add_client_note", {
        clientId: Number(clientId),
        contenu,
      })
    ),

  // Supprimer une note client
  deleteNote: (clientId, noteId) =>
    wrapOne(
      apiClient.invoke("delete_client_note", {
        clientId: Number(clientId),
        noteId: Number(noteId),
      })
    ),

  // Exporter la liste en CSV
  export: (params = {}) =>
    apiClient.invoke("export_clients_csv", { params }),
};

export default clientsApi;
