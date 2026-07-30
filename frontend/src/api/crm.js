import apiClient from './client';

export const crmApi = {
  getRelances: () => apiClient.invoke('get_crm_relances'),
  createRelance: (data) => apiClient.invoke('create_crm_relance', { data: normalizeRelance(data) }),
  closeRelance: (data) => apiClient.invoke('close_crm_relance', { data: { id: Number(data.id), notes: data.notes?.trim() || null } }),
  getEcheances: () => apiClient.invoke('get_crm_echeances'),
  createEcheance: (data) => apiClient.invoke('create_crm_echeance', { data: normalizeEcheance(data) }),
  getOpportunites: () => apiClient.invoke('get_crm_opportunites'),
  createOpportunite: (data) => apiClient.invoke('create_crm_opportunite', { data: normalizeOpportunite(data) }),
  updateOpportuniteStatut: (data) => apiClient.invoke('update_crm_opportunite_statut', { data: { id: Number(data.id), statut: data.statut, etape: data.etape?.trim() || null } }),
  getClientHistory: (clientId) => apiClient.invoke('get_crm_client_history', { clientId: Number(clientId) }),
};

const normalizeRelance = (data) => ({
  client_id: Number(data.client_id),
  type: data.type || 'APPEL',
  sujet: data.sujet?.trim() || '',
  date_prevue: data.date_prevue || null,
  responsable: data.responsable?.trim() || null,
  notes: data.notes?.trim() || null,
});

const normalizeEcheance = (data) => ({
  client_id: Number(data.client_id),
  titre: data.titre?.trim() || '',
  type: data.type || 'COMMERCIALE',
  date_echeance: data.date_echeance || null,
  notes: data.notes?.trim() || null,
});

const normalizeOpportunite = (data) => ({
  client_id: Number(data.client_id),
  titre: data.titre?.trim() || '',
  etape: data.etape || 'NOUVELLE',
  montant_estime: Number(data.montant_estime) || 0,
  probabilite: Number(data.probabilite) || 0,
  date_cloture_prevue: data.date_cloture_prevue || null,
  source: data.source?.trim() || null,
  notes: data.notes?.trim() || null,
});

export default crmApi;
