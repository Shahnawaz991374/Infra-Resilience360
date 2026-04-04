import { Link } from 'react-router';
import { Home } from 'lucide-react';
import ModuleBackground from '../components/ModuleBackground';

export default function NotFound() {
  return (
    <ModuleBackground>
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="text-center">
        <h1 className="text-6xl font-bold text-gray-900 mb-4">404</h1>
        <h2 className="text-2xl font-semibold text-gray-700 mb-4">Page Not Found</h2>
        <p className="text-gray-600 mb-8">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <Link
          to="/"
          className="inline-flex items-center gap-2 bg-indigo-600 text-white px-6 py-3 rounded-lg hover:bg-indigo-700 transition-colors font-semibold"
        >
          <Home className="w-5 h-5" />
          Go to Home
        </Link>
      </div>
    </div>
    </ModuleBackground>
  );
}
