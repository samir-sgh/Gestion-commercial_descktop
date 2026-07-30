import { create } from 'zustand';
import { persist } from 'zustand/middleware';

const useSettingsStore = create(
  persist(
    (set) => ({
      general: {
        nom_entreprise: 'Super entreprise',
        logo: '',
        ice: '',
        rc: '',
        identifiant_fiscal: '',
        patente: '',
        adresse: '123 Avenue Mohamed V, Casablanca',
        telephone: '+212 600 000 000',
        email_contact: 'contact@superentreprise.com',
        devise: 'MAD',
        tva_default: '20',
        numbering_facture_prefix: 'FAC',
        numbering_facture_next: '1',
        numbering_devis_prefix: 'DEV',
        numbering_devis_next: '1',
        numbering_bc_prefix: 'BC',
        numbering_bc_next: '1',
        numbering_br_prefix: 'BR',
        numbering_br_next: '1',
        print_template_facture: 'standard',
        print_template_devis: 'standard',
        print_template_ticket: 'compact',
        print_footer: 'Merci pour votre confiance'
      },
      apparence: {
        theme: 'light',
        format_date: 'DD/MM/YYYY',
        format_heure: '24h',
        compact_mode: false
      },
      notif: {
        email_alertes: true,
        factures_impayees: true,
        devis_acceptes: true,
        stock_bas: true,
        rapport_hebdomadaire: false
      },
      securite: {
        two_factor: false,
        session_timeout: '30'
      },
      sauvegarde: {
        auto_backup: true,
        frequence: 'daily'
      },
      updateGeneral: (data) => set((state) => ({ general: { ...state.general, ...data } })),
      updateApparence: (data) => set((state) => ({ apparence: { ...state.apparence, ...data } })),
      updateNotif: (data) => set((state) => ({ notif: { ...state.notif, ...data } })),
      updateSecurite: (data) => set((state) => ({ securite: { ...state.securite, ...data } })),
      updateSauvegarde: (data) => set((state) => ({ sauvegarde: { ...state.sauvegarde, ...data } })),
    }),
    {
      name: 'gc-settings-storage',
    }
  )
);

export default useSettingsStore;
