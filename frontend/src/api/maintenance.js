import apiClient from './client';

export const maintenanceApi = {
  getEquipements: () => apiClient.invoke('get_maintenance_equipements'),
  createEquipement: (data) => apiClient.invoke('create_maintenance_equipement', { data: normalizeEquipement(data) }),
  getInterventions: () => apiClient.invoke('get_maintenance_interventions'),
  getIntervention: (id) => apiClient.invoke('get_maintenance_intervention', { id: Number(id) }),
  createIntervention: (data) => apiClient.invoke('create_maintenance_intervention', { data: normalizeIntervention(data) }),
  closeIntervention: (data) => apiClient.invoke('close_maintenance_intervention', { data: normalizeClose(data) }),
  getHistory: (equipementId) => apiClient.invoke('get_maintenance_history', { equipementId: Number(equipementId) }),
};

const text = (value) => value?.trim() || null;

const normalizeEquipement = (data) => ({
  code: data.code?.trim() || '',
  nom: data.nom?.trim() || '',
  type: text(data.type),
  marque: text(data.marque),
  modele: text(data.modele),
  numero_serie: text(data.numero_serie),
  localisation: text(data.localisation),
  date_mise_service: data.date_mise_service || null,
  notes: text(data.notes),
});

const normalizeIntervention = (data) => ({
  equipement_id: Number(data.equipement_id),
  depot_id: data.depot_id ? Number(data.depot_id) : null,
  type: data.type || 'PREVENTIVE',
  priorite: data.priorite || 'NORMALE',
  date_prevue: data.date_prevue || null,
  technicien: text(data.technicien),
  description: text(data.description),
  pieces: Array.isArray(data.pieces)
    ? data.pieces
        .filter((piece) => piece.produit_id && Number(piece.quantite) > 0)
        .map((piece) => ({
          produit_id: Number(piece.produit_id),
          quantite: Number(piece.quantite),
          cout_unitaire: piece.cout_unitaire === '' || piece.cout_unitaire == null ? null : Number(piece.cout_unitaire),
        }))
    : [],
});

const normalizeClose = (data) => ({
  id: Number(data.id),
  diagnostic: text(data.diagnostic),
  solution: text(data.solution),
  cout_main_oeuvre: data.cout_main_oeuvre === '' || data.cout_main_oeuvre == null ? null : Number(data.cout_main_oeuvre),
});

export default maintenanceApi;
