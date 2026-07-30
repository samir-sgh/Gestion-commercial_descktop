import { cn } from '../../lib/utils';

export const DEVIS_STATUSES = [
  { value: 'BROUILLON', label: 'Brouillon' },
  { value: 'ENVOYE', label: 'Envoyé' },
  { value: 'EN_ATTENTE', label: 'En attente' },
  { value: 'PARTIELLEMENT_ACCEPTE', label: 'Partiellement accepté' },
  { value: 'ACCEPTE', label: 'Accepté' },
  { value: 'REFUSE', label: 'Refusé' },
  { value: 'ANNULE', label: 'Annulé' },
  { value: 'EXPIRE', label: 'Expiré' },
  { value: 'CONVERTI', label: 'Converti' },
];

const devisStatusConfig = {
  BROUILLON: { label: 'Brouillon', color: 'badge-gray' },
  ENVOYE: { label: 'Envoyé', color: 'badge-info' },
  EN_ATTENTE: { label: 'En attente', color: 'badge-warning' },
  PARTIELLEMENT_ACCEPTE: { label: 'Partiellement accepté', color: 'badge-warning' },
  ACCEPTE: { label: 'Accepté', color: 'badge-success' },
  REFUSE: { label: 'Refusé', color: 'badge-danger' },
  ANNULE: { label: 'Annulé', color: 'badge-danger' },
  EXPIRE: { label: 'Expiré', color: 'badge-warning' },
  CONVERTI: { label: 'Converti', color: 'badge-success' },
};

const factureStatusConfig = {
  ENVOYEE: { label: 'Envoyée', color: 'badge-info' },
  PARTIELLEMENT_PAYEE: { label: 'Partiellement payée', color: 'badge-warning' },
  PAYEE: { label: 'Payée', color: 'badge-success' },
  ANNULEE: { label: 'Annulée', color: 'badge-danger' },
};

const bonCommandeStatusConfig = {
  PARTIELLEMENT_RECU: { label: 'Partiellement reçu', color: 'badge-warning' },
  RECU: { label: 'Reçu', color: 'badge-success' },
  ANNULE: { label: 'Annulé', color: 'badge-danger' },
};

const bonReceptionStatusConfig = {
  EN_ATTENTE: { label: 'En attente', color: 'badge-warning' },
  VALIDE: { label: 'Validé', color: 'badge-success' },
  PARTIEL: { label: 'Partiel', color: 'badge-warning' },
};

const genericStatusConfig = {
  ACTIF: { label: 'Actif', color: 'badge-success' },
  INACTIF: { label: 'Inactif', color: 'badge-gray' },
};

const statusConfig = {
  ...devisStatusConfig,
  ...factureStatusConfig,
  ...bonCommandeStatusConfig,
  ...bonReceptionStatusConfig,
  ...genericStatusConfig,
};

export default function StatusBadge({ status, className }) {
  const config = statusConfig[status] || { label: status, color: 'badge-gray' };

  return (
    <span className={cn(config.color, className)}>
      {config.label}
    </span>
  );
}
