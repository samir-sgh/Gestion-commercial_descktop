import apiClient from './client';

export const productionApi = {
  getBoms: () => apiClient.invoke('get_production_boms'),
  getBom: (id) => apiClient.invoke('get_production_bom', { id: Number(id) }),
  saveBom: (data) => apiClient.invoke('save_production_bom', { data: normalizeBom(data) }),
  getOrdres: () => apiClient.invoke('get_ordres_fabrication'),
  getOrdre: (id) => apiClient.invoke('get_ordre_fabrication', { id: Number(id) }),
  createOrdre: (data) => apiClient.invoke('create_ordre_fabrication', { data: normalizeOrdre(data) }),
  validateOrdre: (id) => apiClient.invoke('validate_ordre_fabrication', { id: Number(id) }),
};

const normalizeBom = (data) => ({
  produit_fini_id: Number(data.produit_fini_id),
  nom: data.nom?.trim() || '',
  quantite_base: Number(data.quantite_base) || 1,
  lignes: Array.isArray(data.lignes)
    ? data.lignes
        .filter((line) => line.composant_id && Number(line.quantite) > 0)
        .map((line) => ({
          composant_id: Number(line.composant_id),
          quantite: Number(line.quantite),
          cout_unitaire: line.cout_unitaire === '' || line.cout_unitaire == null ? null : Number(line.cout_unitaire),
        }))
    : [],
});

const normalizeOrdre = (data) => ({
  bom_id: Number(data.bom_id),
  depot_id: Number(data.depot_id),
  quantite: Number(data.quantite) || 1,
  date_prevue: data.date_prevue || null,
  notes: data.notes?.trim() || null,
});

export default productionApi;
