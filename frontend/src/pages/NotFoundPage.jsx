import { Link } from 'react-router-dom';
import { FileQuestion, ArrowLeft } from 'lucide-react';

export default function NotFoundPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100 p-4">
      <div className="text-center max-w-md">
        <div className="w-20 h-20 bg-accent-50 rounded-full flex items-center justify-center mx-auto mb-6">
          <FileQuestion size={40} className="text-accent-500" />
        </div>
        <h1 className="text-4xl font-bold text-gray-900 mb-2">404</h1>
        <h2 className="text-xl font-semibold text-gray-700 mb-3">Page introuvable</h2>
        <p className="text-gray-500 text-sm mb-8">
          La page que vous recherchez n'existe pas ou a été déplacée.
        </p>
        <Link to="/dashboard" className="btn-primary">
          <ArrowLeft size={16} />
          Retour au Dashboard
        </Link>
      </div>
    </div>
  );
}
