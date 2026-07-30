import { useState, useEffect, useCallback } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Search,
  Filter,
  Download,
  Users,
  Building2,
  User,
  Eye,
  Edit,
  Trash2,
  Phone,
  Mail,
  Pause,
  Play,
  ChevronLeft,
  ChevronRight,
  X,
} from "lucide-react";
import clientsApi from "../api/clients";
import ActionBar from "../components/shell/ActionBar";
import StatusBadge from "../components/shared/StatusBadge";
import ConfirmDialog from "../components/shared/ConfirmDialog";
import LoadingSpinner from "../components/shared/LoadingSpinner";
import toast from "react-hot-toast";
import { cn } from "../lib/utils";
import { formatMontant } from "../utils/formatters";
import { formatClientName } from "../utils/clientName";

export default function ClientsPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [clients, setClients] = useState([]);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    totalPages: 0,
  });

  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(searchParams.get("search") || "");
  const [filters, setFilters] = useState({
    type: searchParams.get("type") || "",
    actif: searchParams.get("actif") || "",
  });

  const [showFilters, setShowFilters] = useState(false);

  // Pop-up 1: Désactivation (Soft Delete via l'icône X)
  const [deleteDialog, setDeleteDialog] = useState({
    open: false,
    client: null,
  });
  const [deleteLoading, setDeleteLoading] = useState(false);

  // Pop-up 2: Suppression Définitive (Hard Delete via la poubelle Trash2)
  const [removeDialog, setRemoveDialog] = useState({
    open: false,
    client: null,
  });
  const [removeLoading, setRemoveLoading] = useState(false);

  const normalizeClientsResponse = (result) => {
    const response = result?.data || result || {};

    return {
      data: response?.data || [],
      pagination: response?.pagination || {
        total: response?.data?.length || 0,
        page: 1,
        totalPages: 1,
      },
    };
  };

  const getErrorMessage = (error, fallback) => {
    if (typeof error === "string") return error;
    if (error?.message) return error.message;
    return fallback;
  };

  const fetchClients = useCallback(
    async (page = 1) => {
      setLoading(true);

      try {
        const params = { page, limit: 20 };

        if (search) params.search = search;
        if (filters.type) params.type = filters.type;
        if (filters.actif === "true") params.actif = true;
        if (filters.actif === "false") params.actif = false;

        const result = await clientsApi.getAll(params);
        const normalized = normalizeClientsResponse(result);

        setClients(normalized.data);
        setPagination(normalized.pagination);
      } catch (error) {
        toast.error(error?.data || error?.message || String(error) || "Erreur lors du chargement des clients");
      } finally {
        setLoading(false);
      }
    },
    [search, filters]
  );

  useEffect(() => {
    fetchClients(parseInt(searchParams.get("page")) || 1);
  }, [fetchClients, searchParams]);

  const handleSearch = (e) => {
    e.preventDefault();
    setSearchParams({ search, page: "1" });
  };

  const handleToggleActive = async () => {
    if (!deleteDialog.client) return;

    setDeleteLoading(true);

    try {
      if (deleteDialog.client.actif) {
        await clientsApi.delete(deleteDialog.client.id);
        toast.success("Client désactivé avec succès");
      } else {
        await clientsApi.activate(deleteDialog.client.id);
        toast.success("Client activé avec succès");
      }
      setDeleteDialog({ open: false, client: null });
      fetchClients(pagination.page);
    } catch (error) {
      toast.error(
        getErrorMessage(error, deleteDialog.client.actif ? "Erreur lors de la désactivation" : "Erreur lors de l'activation")
      );
    } finally {
      setDeleteLoading(false);
    }
  };

  // Traitement dyal la Suppression définitive (Hard Delete)
  const handleRemove = async () => {
    if (!removeDialog.client) return;

    setRemoveLoading(true);

    try {
      await clientsApi.remove(removeDialog.client.id);
      toast.success("Client supprimé définitivement de la base de données");
      setRemoveDialog({ open: false, client: null });
      fetchClients(pagination.page); // Recharger la page actuelle
    } catch (error) {
      toast.error(
        getErrorMessage(error, "Erreur lors de la suppression définitive")
      );
    } finally {
      setRemoveLoading(false);
    }
  };

  const handleExport = async () => {
    try {
      const result = await clientsApi.export(filters);

      const csvContent =
        typeof result === "string"
          ? result
          : result?.data || "";

      const url = window.URL.createObjectURL(
        new Blob([csvContent], { type: "text/csv;charset=utf-8;" })
      );

      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", "clients.csv");
      document.body.appendChild(link);
      link.click();
      link.remove();

      window.URL.revokeObjectURL(url);

      toast.success("Export CSV téléchargé");
    } catch (error) {
      toast.error("Erreur lors de l'export");
    }
  };

  const goToPage = (page) => {
    const params = new URLSearchParams(searchParams);
    params.set("page", page);
    setSearchParams(params);
  };

  return (
    <div className="space-y-6">
      <ActionBar
        title="Clients"
        subtitle={`${pagination.total} client${pagination.total > 1 ? 's' : ''} au total`}
        actions={[
          { label: 'Exporter', onClick: handleExport },
          { label: 'Nouveau client', to: '/clients/new', primary: true },
        ]}
      />

      <div className="card p-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <form onSubmit={handleSearch} className="flex-1 relative">
            <Search
              size={18}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
            />

            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher par nom, email, téléphone, ICE..."
              className="input pl-11"
            />
          </form>

          <button
            onClick={() => setShowFilters(!showFilters)}
            className={cn(
              "btn-secondary",
              showFilters && "bg-accent-50 border-accent-300"
            )}
          >
            <Filter size={16} />
            Filtres
          </button>
        </div>

        {showFilters && (
          <div className="flex flex-wrap gap-3 mt-3 pt-3 border-t border-gray-100 animate-fade-in">
            <select
              value={filters.type}
              onChange={(e) =>
                setFilters((f) => ({
                  ...f,
                  type: e.target.value,
                }))
              }
              className="input w-auto text-sm py-2"
            >
              <option value="">Tous les types</option>
              <option value="ENTREPRISE">Entreprise</option>
              <option value="PARTICULIER">Particulier</option>
            </select>

            <select
              value={filters.actif}
              onChange={(e) =>
                setFilters((f) => ({
                  ...f,
                  actif: e.target.value,
                }))
              }
              className="input w-auto text-sm py-2"
            >
              <option value="">Tous les statuts</option>
              <option value="true">Actifs</option>
              <option value="false">Inactifs</option>
            </select>

            <button
              onClick={() => {
                setFilters({ type: "", actif: "" });
                setSearch("");
                setSearchParams({ page: "1" });
              }}
              className="btn-ghost btn-sm text-gray-500"
            >
              <X size={14} />
              Réinitialiser
            </button>
          </div>
        )}
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : clients.length === 0 ? (
        <div className="card p-12 text-center">
          <Users size={48} className="mx-auto text-gray-300 mb-4" />

          <h3 className="text-lg font-semibold text-gray-700 mb-2">
            Aucun client trouvé
          </h3>

          <p className="text-gray-500 text-sm mb-4">
            {search
              ? "Aucun résultat pour votre recherche"
              : "Commencez par ajouter votre premier client"}
          </p>

          {!search && (
            <Link to="/clients/new" className="btn-primary">
              <Plus size={16} />
              Ajouter un client
            </Link>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {clients.map((client) => (
            <div
              key={client.id}
              className={cn(
                'card p-5 transition-colors group relative border-l-4',
                client.type === 'ENTREPRISE'
                  ? 'border-l-accent-500 bg-accent-50/30 hover:border-accent-300'
                  : 'border-l-primary-500 bg-primary-50/30 hover:border-primary-300'
              )}
            >
              <div className="flex justify-between items-start mb-4">
                <div className={cn(
                  'w-12 h-12 rounded-xl flex items-center justify-center',
                  client.type === 'ENTREPRISE' ? 'bg-accent-100 text-accent-600' : 'bg-primary-100 text-primary-600'
                )}>
                  {client.type === 'ENTREPRISE' ? <Building2 size={24} /> : <User size={24} />}
                </div>

                <div className="flex flex-col items-end gap-2">
                  <span className={cn('badge', client.type === 'ENTREPRISE' ? 'bg-accent-100 text-accent-700' : 'bg-primary-100 text-primary-700')}>
                    {client.type === 'ENTREPRISE' ? 'Entreprise' : 'Particulier'}
                  </span>
                  <StatusBadge status={client.actif ? 'ACTIF' : 'INACTIF'} />
                </div>
              </div>

              <h3 className="text-lg font-semibold text-gray-900 mb-1 truncate">
                {formatClientName(client)}
              </h3>
              <p className="text-sm text-gray-500 truncate">{client.ville || 'Pas de ville renseignée'}</p>

              <div className="mt-4 space-y-2 text-sm">
                {client.email && (
                  <p className="flex items-center gap-2 text-gray-500 truncate">
                    <Mail size={14} />
                    {client.email}
                  </p>
                )}
                {client.telephone && (
                  <p className="flex items-center gap-2 text-gray-500">
                    <Phone size={14} />
                    {client.telephone}
                  </p>
                )}
                <p className="flex items-center justify-between pt-2 border-t border-gray-100 text-sm">
                  <span className="text-gray-500">ICE</span>
                  <span className="font-mono text-gray-700">{client.ice || '—'}</span>
                </p>
                <p className="flex items-center justify-between text-sm">
                  <span className="text-gray-500">Crédit</span>
                  <span className="font-medium text-gray-800">
                    {client.limite_credit ? formatMontant(client.limite_credit) : '—'}
                  </span>
                </p>
              </div>

              <div className="pt-4 mt-4 border-t border-gray-100 flex items-center justify-between">
                <div className="flex gap-2">
                  <Link to={`/clients/${client.id}`} className="text-gray-400 hover:text-accent-600 p-1.5 transition-colors" title="Voir">
                    <Eye size={16} />
                  </Link>
                  <Link to={`/clients/${client.id}/edit`} className="text-gray-400 hover:text-accent-600 p-1.5 transition-colors" title="Modifier">
                    <Edit size={16} />
                  </Link>
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={() => setDeleteDialog({ open: true, client })}
                    className={`p-1.5 rounded-lg transition-colors ${client.actif ? 'hover:bg-warning-50 text-warning-500 hover:text-warning-700' : 'hover:bg-success-50 text-success-500 hover:text-success-700'}`}
                    title={client.actif ? 'Désactiver' : 'Activer'}
                  >
                    {client.actif ? <Pause size={16} /> : <Play size={16} />}
                  </button>
                  <button
                    onClick={() => setRemoveDialog({ open: true, client })}
                    className="p-1.5 rounded-lg hover:bg-danger-50 text-danger-500 hover:text-danger-700 transition-colors"
                    title="Supprimer définitivement"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            </div>
          ))}
          </div>

          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100">
              <p className="text-sm text-gray-500">
                Page {pagination.page} sur {pagination.totalPages}
                <span className="hidden sm:inline">
                  {" "}
                  — {pagination.total} résultats
                </span>
              </p>

              <div className="flex items-center gap-1">
                <button
                  onClick={() => goToPage(pagination.page - 1)}
                  disabled={pagination.page <= 1}
                  className="btn-ghost btn-sm"
                >
                  <ChevronLeft size={16} />
                </button>

                {Array.from(
                  { length: Math.min(5, pagination.totalPages) },
                  (_, i) => {
                    let pageNum;

                    if (pagination.totalPages <= 5) {
                      pageNum = i + 1;
                    } else if (pagination.page <= 3) {
                      pageNum = i + 1;
                    } else if (
                      pagination.page >=
                      pagination.totalPages - 2
                    ) {
                      pageNum = pagination.totalPages - 4 + i;
                    } else {
                      pageNum = pagination.page - 2 + i;
                    }

                    return (
                      <button
                        key={pageNum}
                        onClick={() => goToPage(pageNum)}
                        className={cn(
                          "btn-ghost btn-sm min-w-[36px]",
                          pageNum === pagination.page &&
                          "bg-accent-50 text-accent-700 font-semibold"
                        )}
                      >
                        {pageNum}
                      </button>
                    );
                  }
                )}

                <button
                  onClick={() => goToPage(pagination.page + 1)}
                  disabled={pagination.page >= pagination.totalPages}
                  className="btn-ghost btn-sm"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Pop-up pour la Désactivation (Soft Delete) */}
      <ConfirmDialog
        open={deleteDialog.open}
        onClose={() =>
          setDeleteDialog({
            open: false,
            client: null,
          })
        }
        onConfirm={handleToggleActive}
        title={deleteDialog.client?.actif ? "Désactiver ce client ?" : "Activer ce client ?"}
        message={
          deleteDialog.client?.actif
            ? `Êtes-vous sûr de vouloir désactiver le client "${formatClientName(deleteDialog.client)}" ?`
            : `Êtes-vous sûr de vouloir activer le client "${formatClientName(deleteDialog.client)}" ?`
        }
        confirmLabel={deleteDialog.client?.actif ? "Désactiver" : "Activer"}
        loading={deleteLoading}
      />

      {/* Pop-up pour la Suppression Définitive (Hard Delete) */}
      <ConfirmDialog
        open={removeDialog.open}
        onClose={() =>
          setRemoveDialog({
            open: false,
            client: null,
          })
        }
        onConfirm={handleRemove}
        title="Supprimer définitivement ce client ?"
        message={`ATTENTION: Êtes-vous sûr de vouloir supprimer définitivement le client "${formatClientName(removeDialog.client)}" ? Cette action est irréversible et supprimera toutes ses données de la base SQLite.`}
        confirmLabel="Supprimer définitivement"
        variant="danger" // si ton ConfirmDialog supporte les couleurs (danger/rouge)
        loading={removeLoading}
      />
    </div>
  );
}
