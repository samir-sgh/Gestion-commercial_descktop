import { useState } from "react";
import { useNavigate, Navigate } from "react-router-dom";
import { Eye, EyeOff, Loader2, Lock, Mail } from "lucide-react";
import useAuthStore from "../store/authStore";
import toast from "react-hot-toast";
import BrandLogo from "../components/brand/BrandLogo";

export default function LoginPage() {
  const { login, isAuthenticated, isLoading } = useAuthStore();
  const navigate = useNavigate();

  const [form, setForm] = useState({ email: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});

  if (isAuthenticated && !isLoading) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleChange = (e) => {
    const { name, value } = e.target;

    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));

    if (errors[name]) {
      setErrors((prev) => ({
        ...prev,
        [name]: "",
      }));
    }
  };

  const validate = () => {
    const newErrors = {};

    if (!form.email) {
      newErrors.email = "L'email est requis";
    } else if (!/\S+@\S+\.\S+/.test(form.email)) {
      newErrors.email = "Email invalide";
    }

    if (!form.password) {
      newErrors.password = "Le mot de passe est requis";
    }

    setErrors(newErrors);

    return Object.keys(newErrors).length === 0;
  };

  const getErrorMessage = (error) => {
    if (typeof error === "string") return error;
    if (error?.message) return error.message;
    return "Erreur de connexion";
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!validate()) return;

    setLoading(true);

    try {
      await login(form.email, form.password);
      toast.success("Connexion réussie");
      navigate("/dashboard", { replace: true });
    } catch (error) {
      const message = getErrorMessage(error);
      toast.error(message);
      setErrors({ general: message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex">
      <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-primary-500 via-primary-600 to-primary-800 relative overflow-hidden">
        <div className="absolute inset-0">
          <div className="absolute top-20 left-20 w-72 h-72 bg-accent-500/10 rounded-full blur-3xl" />
          <div className="absolute bottom-20 right-20 w-96 h-96 bg-accent-500/5 rounded-full blur-3xl" />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-white/5 rounded-full" />
        </div>

        <div className="relative flex flex-col justify-center px-16 text-white z-10">
          <div className="flex items-center gap-4 mb-8">
            <BrandLogo />
          </div>

          <div className="space-y-6 max-w-md">
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 bg-white/10 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5">
                <span className="text-accent-400 font-bold">01</span>
              </div>
              <div>
                <h3 className="font-semibold mb-1">Gestion des ventes</h3>
                <p className="text-white/60 text-sm">
                  Devis, factures, paiements — tout en un seul endroit
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4">
              <div className="w-10 h-10 bg-white/10 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5">
                <span className="text-accent-400 font-bold">02</span>
              </div>
              <div>
                <h3 className="font-semibold mb-1">Suivi du stock</h3>
                <p className="text-white/60 text-sm">
                  Mouvements, valorisation CMUP, alertes automatiques
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4">
              <div className="w-10 h-10 bg-white/10 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5">
                <span className="text-accent-400 font-bold">03</span>
              </div>
              <div>
                <h3 className="font-semibold mb-1">Rapports & Analytics</h3>
                <p className="text-white/60 text-sm">
                  Tableaux de bord, KPIs, exports PDF et Excel
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center p-8 bg-gray-50">
        <div className="w-full max-w-md">
          <div className="lg:hidden flex items-center gap-3 mb-8">
            <BrandLogo />
          </div>

          <div className="bg-white rounded-2xl shadow-lg border border-gray-200 p-8">
            <div className="text-center mb-8">
              <h2 className="text-2xl font-bold text-gray-900">Connexion</h2>
              <p className="text-gray-500 text-sm mt-1">
                Connectez-vous à votre compte
              </p>
            </div>

            {errors.general && (
              <div className="mb-4 p-3 bg-danger-50 border border-danger-200 rounded-lg text-danger-700 text-sm">
                {errors.general}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label htmlFor="email" className="label">
                  Email
                </label>

                <div className="relative">
                  <Mail
                    size={18}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
                  />

                  <input
                    id="email"
                    name="email"
                    type="email"
                    value={form.email}
                    onChange={handleChange}
                    className={`input pl-11 ${
                      errors.email ? "input-error" : ""
                    }`}
                    placeholder="votre@email.com"
                    autoComplete="email"
                    autoFocus
                  />
                </div>

                {errors.email && (
                  <p className="mt-1 text-xs text-danger-500">
                    {errors.email}
                  </p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="password" className="label mb-0">
                    Mot de passe
                  </label>

                  <button
                    type="button"
                    className="text-xs text-accent-600 hover:text-accent-700 font-medium"
                    onClick={() =>
                      toast("Contactez l'administrateur pour réinitialiser.")
                    }
                  >
                    Mot de passe oublié ?
                  </button>
                </div>

                <div className="relative">
                  <Lock
                    size={18}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
                  />

                  <input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    value={form.password}
                    onChange={handleChange}
                    className={`input pl-11 pr-11 ${
                      errors.password ? "input-error" : ""
                    }`}
                    placeholder="••••••••"
                    autoComplete="current-password"
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>

                {errors.password && (
                  <p className="mt-1 text-xs text-danger-500">
                    {errors.password}
                  </p>
                )}
              </div>

              <button
                type="submit"
                className="btn-primary w-full py-3"
                disabled={loading}
              >
                {loading ? (
                  <>
                    <Loader2 size={18} className="animate-spin" />
                    Connexion en cours...
                  </>
                ) : (
                  "Se connecter"
                )}
              </button>
            </form>
          </div>

          <p className="text-center text-xs text-gray-400 mt-6">
            © 2026 OmniGest — Tous droits réservés
          </p>
        </div>
      </div>
    </div>
  );
}
