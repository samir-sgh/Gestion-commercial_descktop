import apiClient from './client';

export const qualiteApi = {
  getControles: () => apiClient.invoke('get_qualite_controles'),
  createControle: (data) => apiClient.invoke('create_qualite_controle', { data: normalizeControle(data) }),
  getNonConformites: () => apiClient.invoke('get_qualite_non_conformites'),
  getActions: () => apiClient.invoke('get_qualite_actions'),
  createAction: (data) => apiClient.invoke('create_qualite_action', { data: normalizeAction(data) }),
  closeAction: (data) => apiClient.invoke('close_qualite_action', { data: { id: Number(data.id), resultat: data.resultat?.trim() || null } }),
  getDocuments: () => apiClient.invoke('get_qualite_documents'),
  createDocument: (data) => apiClient.invoke('create_qualite_document', { data: normalizeDocument(data) }),
};

const normalizeControle = (data) => ({
  bon_reception_id: data.bon_reception_id ? Number(data.bon_reception_id) : null,
  resultat: data.resultat || 'EN_ATTENTE',
  controleur: data.controleur?.trim() || null,
  date_controle: data.date_controle || null,
  notes: data.notes?.trim() || null,
  non_conformites: Array.isArray(data.non_conformites)
    ? data.non_conformites
        .filter((item) => item.description?.trim())
        .map((item) => ({
          produit_id: item.produit_id ? Number(item.produit_id) : null,
          type: item.type || 'RECEPTION',
          gravite: item.gravite || 'MINEURE',
          description: item.description.trim(),
          decision: item.decision?.trim() || null,
        }))
    : [],
});

const normalizeAction = (data) => ({
  non_conformite_id: Number(data.non_conformite_id),
  titre: data.titre?.trim() || '',
  responsable: data.responsable?.trim() || null,
  date_echeance: data.date_echeance || null,
  description: data.description?.trim() || null,
});

const normalizeDocument = (data) => ({
  controle_id: data.controle_id ? Number(data.controle_id) : null,
  non_conformite_id: data.non_conformite_id ? Number(data.non_conformite_id) : null,
  titre: data.titre?.trim() || '',
  type_document: data.type_document?.trim() || null,
  chemin: data.chemin?.trim() || null,
  notes: data.notes?.trim() || null,
});

export default qualiteApi;
