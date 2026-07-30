import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Save, ArrowLeft, Building2, User, AlertTriangle, Loader2,
} from 'lucide-react';
import clientsApi from '../api/clients';
import LoadingSpinner from '../components/shared/LoadingSpinner';
import toast from 'react-hot-toast';
import { cn } from '../lib/utils';

const emptyForm = {
  type: 'ENTREPRISE',
  nom: '',
  prenom: '',
  email: '',
  telephone: '',
  adresse: '',
  ville: '',
  code_postal: '',
  pays: 'Maroc',
  ice: '',
  if_fiscal: '',
  rc: '',
  notes: '',
  limite_credit: 0,
};

export default function ClientFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEdit = Boolean(id);

  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [pageLoading, setPageLoading] = useState(isEdit);
  const [duplicates, setDuplicates] = useState(null);
  const [saving, setSaving] = useState(false);

  // Load client data if editing
  useEffect(() => {
    if (isEdit) {
      const loadClient = async () => {
        try {
          const { data: res } = await clientsApi.getById(id);
          const client = res.data;
          setForm({
            type: client.type || 'ENTREPRISE',
            nom: client.nom || '',
            prenom: client.prenom || '',
            email: client.email || '',
            telephone: client.telephone || '',
            adresse: client.adresse || '',
            ville: client.ville || '',
            code_postal: client.code_postal || '',
            pays: client.pays || 'Maroc',
            ice: client.ice || '',
            if_fiscal: client.if_fiscal || '',
            rc: client.rc || '',
            notes: client.notes || '',
            limite_credit: client.limite_credit || 0,
          });
        } catch (error) {
          toast.error('Erreur lors du chargement du client');
          navigate('/clients');
        } finally {
          setPageLoading(false);
        }
      };
      loadClient();
    }
  }, [id, isEdit, navigate]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: '' }));
    }
    // Clear duplicate warning when email/phone changes
    if ((name === 'email' || name === 'telephone') && duplicates) {
      setDuplicates(null);
    }
  };

  const validate = () => {
    const newErrors = {};
    if (!form.nom.trim()) newErrors.nom = 'Le nom est requis';
    if (form.nom.length < 2) newErrors.nom = 'Le nom doit contenir au moins 2 caractères';
    if (form.email && !/\S+@\S+\.\S+/.test(form.email)) newErrors.email = 'Email invalide';
    if (form.type === 'ENTREPRISE' && !form.ice) {
      newErrors.ice = 'L\'ICE est requis pour une entreprise';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e, force = false) => {
    e?.preventDefault();
    if (!validate()) return;

    setSaving(true);
    try {
      // Nettoyage de la payload : remplacer les chaînes vides par null
      const payload = { ...form };
      Object.keys(payload).forEach(key => {
        if (payload[key] === '') {
          payload[key] = null;
        }
      });
      // Parse des montants
      if (payload.limite_credit !== null) {
        payload.limite_credit = parseFloat(payload.limite_credit) || 0;
      }

      if (!force) {
        const duplicateCheck = await clientsApi.checkDuplicates({
          ...payload,
          exclude_id: isEdit ? Number(id) : null,
        });
        const duplicateData = duplicateCheck?.data?.data || duplicateCheck?.data || duplicateCheck;

        if (duplicateData?.warning && duplicateData?.duplicates?.length > 0) {
          setDuplicates(duplicateData.duplicates);
          setSaving(false);
          return;
        }
      }

      if (isEdit) {
        await clientsApi.update(id, payload);
        toast.success('Client modifié avec succès');
        navigate(`/clients/${id}`);
      } else {
        let res;
        if (force) {
          res = await clientsApi.createForce(payload);
        } else {
          res = await clientsApi.create(payload);
        }

        const created = res?.data || res;

        if (created?.warning && created?.duplicates?.length > 0) {
          setDuplicates(created.duplicates);
          setSaving(false);
          return;
        }

        const createdId = created?.data?.id || created?.id;

        toast.success("Client créé avec succès");
        navigate("/clients");
      }
    } catch (error) {
      const message = error.response?.data?.message || error?.data || error?.message || 'Erreur lors de l\'enregistrement';
      toast.error(message);
      if (error.response?.data?.errors) {
        const fieldErrors = {};
        error.response.data.errors.forEach(err => {
          fieldErrors[err.field] = err.message;
        });
        setErrors(fieldErrors);
      }
    } finally {
      setSaving(false);
    }
  };

  if (pageLoading) return <LoadingSpinner />;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <button onClick={() => navigate(-1)} className="btn-ghost p-2 rounded-lg">
          <ArrowLeft size={20} />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            {isEdit ? 'Modifier le client' : 'Nouveau client'}
          </h1>
          <p className="text-gray-500 text-sm mt-0.5">
            {isEdit ? `Modification de ${form.nom}` : 'Remplissez les informations du client'}
          </p>
        </div>
      </div>

      {/* Duplicate Warning */}
      {duplicates && (
        <div className="card p-4 border-warning-300 bg-warning-50 animate-slide-up">
          <div className="flex items-start gap-3">
            <AlertTriangle size={20} className="text-warning-600 flex-shrink-0 mt-0.5" />
            <div className="flex-1">
              <h3 className="font-semibold text-warning-800">Doublons potentiels détectés</h3>
              <ul className="mt-2 space-y-1">
                {duplicates.map((dup, i) => (
                  <li key={i} className="text-sm text-warning-700">
                    Un client avec le même <strong>{dup.field === 'email' ? 'email' : 'téléphone'}</strong> existe déjà :
                    <strong> {dup.existingClient}</strong>
                  </li>
                ))}
              </ul>
              <div className="flex items-center gap-3 mt-3">
                {!isEdit && (
                  <button
                    onClick={(e) => handleSubmit(e, true)}
                    className="btn-sm bg-warning-600 text-white hover:bg-warning-700 rounded-lg px-3 py-1.5 text-xs font-medium"
                  >
                    Créer quand même
                  </button>
                )}
                <button
                  onClick={() => setDuplicates(null)}
                  className="btn-sm btn-ghost text-xs"
                >
                  Corriger
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Type Selection */}
        <div className="card p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Type de client</h2>
          <div className="grid grid-cols-2 gap-3">
            {[
              { value: 'ENTREPRISE', label: 'Entreprise', icon: Building2, desc: 'Société, SARL, SA...' },
              { value: 'PARTICULIER', label: 'Particulier', icon: User, desc: 'Personne physique' },
            ].map(option => (
              <button
                key={option.value}
                type="button"
                onClick={() => setForm(prev => ({ ...prev, type: option.value }))}
                className={cn(
                  'flex items-center gap-3 p-4 rounded-xl border-2 transition-all duration-200 text-left',
                  form.type === option.value
                    ? 'border-accent-500 bg-accent-50'
                    : 'border-gray-200 hover:border-gray-300'
                )}
              >
                <div className={cn(
                  'w-10 h-10 rounded-lg flex items-center justify-center',
                  form.type === option.value ? 'bg-accent-500 text-white' : 'bg-gray-100 text-gray-500'
                )}>
                  <option.icon size={20} />
                </div>
                <div>
                  <p className="font-medium text-gray-900">{option.label}</p>
                  <p className="text-xs text-gray-500">{option.desc}</p>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* General Info */}
        <div className="card p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Informations générales</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="label">
                Nom <span className="text-danger-500">*</span>
              </label>
              <input
                name="nom"
                value={form.nom}
                onChange={handleChange}
                className={cn('input', errors.nom && 'input-error')}
                placeholder={form.type === 'ENTREPRISE' ? 'Nom de la société' : 'Nom de famille'}
              />
              {errors.nom && <p className="mt-1 text-xs text-danger-500">{errors.nom}</p>}
            </div>
            {form.type === 'PARTICULIER' && (
              <div>
                <label className="label">Prénom</label>
                <input
                  name="prenom"
                  value={form.prenom}
                  onChange={handleChange}
                  className="input"
                  placeholder="Prénom"
                />
              </div>
            )}
            <div>
              <label className="label">Email</label>
              <input
                name="email"
                type="email"
                value={form.email}
                onChange={handleChange}
                className={cn('input', errors.email && 'input-error')}
                placeholder="email@example.com"
              />
              {errors.email && <p className="mt-1 text-xs text-danger-500">{errors.email}</p>}
            </div>
            <div>
              <label className="label">Téléphone</label>
              <input
                name="telephone"
                value={form.telephone}
                onChange={handleChange}
                className="input"
                placeholder="+212 6XX XXX XXX"
              />
            </div>
          </div>
        </div>

        {/* Address */}
        <div className="card p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Adresse</h2>
          <div className="grid grid-cols-1 gap-4">
            <div>
              <label className="label">Adresse</label>
              <textarea
                name="adresse"
                value={form.adresse}
                onChange={handleChange}
                className="input"
                rows={2}
                placeholder="Rue, numéro, quartier..."
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="label">Ville</label>
                <input name="ville" value={form.ville} onChange={handleChange} className="input" placeholder="Casablanca" />
              </div>
              <div>
                <label className="label">Code postal</label>
                <input name="code_postal" value={form.code_postal} onChange={handleChange} className="input" placeholder="20000" />
              </div>
              <div>
                <label className="label">Pays</label>
                <input name="pays" value={form.pays} onChange={handleChange} className="input" />
              </div>
            </div>
          </div>
        </div>

        {/* Fiscal Info (for Entreprise) */}
        {form.type === 'ENTREPRISE' && (
          <div className="card p-6 animate-fade-in">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Informations fiscales</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="label">
                  ICE <span className="text-danger-500">*</span>
                </label>
                <input
                  name="ice"
                  value={form.ice}
                  onChange={handleChange}
                  className={cn('input', errors.ice && 'input-error')}
                  placeholder="000000000000000"
                />
                {errors.ice && <p className="mt-1 text-xs text-danger-500">{errors.ice}</p>}
              </div>
              <div>
                <label className="label">IF (Identifiant Fiscal)</label>
                <input name="if_fiscal" value={form.if_fiscal} onChange={handleChange} className="input" placeholder="00000000" />
              </div>
              <div>
                <label className="label">RC (Registre de Commerce)</label>
                <input name="rc" value={form.rc} onChange={handleChange} className="input" placeholder="000000" />
              </div>
            </div>
          </div>
        )}

        {/* Additional */}
        <div className="card p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Informations complémentaires</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="label">Limite de crédit (MAD)</label>
              <input
                name="limite_credit"
                type="number"
                value={form.limite_credit}
                onChange={handleChange}
                className="input"
                min="0"
                step="0.01"
              />
            </div>
          </div>
          <div className="mt-4">
            <label className="label">Notes internes</label>
            <textarea
              name="notes"
              value={form.notes}
              onChange={handleChange}
              className="input"
              rows={3}
              placeholder="Notes internes sur ce client..."
            />
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-3 pb-6">
          <button type="button" onClick={() => navigate(-1)} className="btn-secondary">
            Annuler
          </button>
          <button type="submit" className="btn-primary" disabled={saving}>
            {saving ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                Enregistrement...
              </>
            ) : (
              <>
                <Save size={16} />
                {isEdit ? 'Enregistrer les modifications' : 'Créer le client'}
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
