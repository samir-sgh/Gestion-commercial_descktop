import { useState, useEffect } from 'react';
import { X, Eye, EyeOff } from 'lucide-react';

const ROLES = [
  { value: 'ADMIN', label: 'Administrateur' },
  { value: 'GESTIONNAIRE_COMMERCIAL', label: 'Gestionnaire Commercial' },
  { value: 'GESTIONNAIRE_STOCK', label: 'Gestionnaire Stock' },
  { value: 'COMPTABLE', label: 'Comptable' },
  { value: 'VENDEUR', label: 'Vendeur' },
];

export default function UserModal({ isOpen, onClose, onSubmit, userToEdit = null }) {
  const [formData, setFormData] = useState({
    nom: '',
    prenom: '',
    email: '',
    password: '',
    role: 'VENDEUR',
    actif: true,
  });

  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    if (userToEdit) {
      setFormData({
        nom: userToEdit.nom || '',
        prenom: userToEdit.prenom || '',
        email: userToEdit.email || '',
        password: '', // Password is empty on edit, unless user wants to change it
        role: userToEdit.role || 'VENDEUR',
        actif: userToEdit.actif ?? true,
      });
    } else {
      setFormData({
        nom: '',
        prenom: '',
        email: '',
        password: '',
        role: 'VENDEUR',
        actif: true,
      });
    }
    setShowPassword(false);
  }, [userToEdit, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit(formData);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden" onClick={e => e.stopPropagation()}>
        <div className="flex justify-between items-center p-6 border-b border-gray-100">
          <h2 className="text-xl font-bold text-gray-900 border-l-4 border-primary-500 pl-3">
            {userToEdit ? 'Modifier l\'utilisateur' : 'Nouvel utilisateur'}
          </h2>
          <button type="button" onClick={onClose} className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors">
            <X size={20} />
          </button>
        </div>
        
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Prénom <span className="text-danger-500">*</span></label>
              <input 
                type="text" required 
                value={formData.prenom}
                onChange={e => setFormData({...formData, prenom: e.target.value})}
                className="input w-full" 
                placeholder="Prénom" 
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Nom <span className="text-danger-500">*</span></label>
              <input 
                type="text" required 
                value={formData.nom}
                onChange={e => setFormData({...formData, nom: e.target.value})}
                className="input w-full" 
                placeholder="Nom" 
              />
            </div>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Email <span className="text-danger-500">*</span></label>
            <input 
              type="email" required 
              value={formData.email}
              onChange={e => setFormData({...formData, email: e.target.value})}
              className="input w-full" 
              placeholder="email@entreprise.com" 
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Rôle <span className="text-danger-500">*</span></label>
            <select 
              value={formData.role}
              onChange={e => setFormData({...formData, role: e.target.value})}
              className="input w-full"
            >
              {ROLES.map(r => (
                <option key={r.value} value={r.value}>{r.label}</option>
              ))}
            </select>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Mot de passe {userToEdit ? '(laisser vide pour ne pas changer)' : <span className="text-danger-500">*</span>}
            </label>
            <div className="relative">
              <input 
                type={showPassword ? "text" : "password"} 
                required={!userToEdit}
                value={formData.password}
                onChange={e => setFormData({...formData, password: e.target.value})}
                className="input w-full pr-10" 
                placeholder={userToEdit ? "•••••••• (vide = inchangé)" : "Saisir le mot de passe"} 
              />
              <button 
                type="button" 
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600 focus:outline-none"
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          {userToEdit && (
            <div className="flex items-center gap-2 mt-4">
              <input 
                type="checkbox" 
                id="actif" 
                checked={formData.actif}
                onChange={e => setFormData({...formData, actif: e.target.checked})}
                className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500" 
              />
              <label htmlFor="actif" className="text-sm font-medium text-gray-700">Compte actif</label>
            </div>
          )}

          <div className="flex justify-end gap-3 pt-4 border-t border-gray-100 mt-6">
            <button type="button" onClick={onClose} className="btn-secondary">
              Annuler
            </button>
            <button type="submit" className="btn-primary shadow-sm shadow-primary-500/30">
              {userToEdit ? 'Enregistrer' : 'Créer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
