import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { PageLoader } from './Loading';

export default function ProtectedRoute({ children, requireRole }: {
  children: ReactNode;
  requireRole?: 'admin';
}) {
  const { user, profile, loading, profileError, refreshProfile } = useAuth();
  const location = useLocation();
  if (loading) return <PageLoader label="Vérification de la session..." />;
  if (!user) return <Navigate to="/connexion" replace state={{ from: location.pathname }} />;
  if (!profile || profileError) return (
    <section className="mx-auto max-w-lg px-4 py-12 text-center">
      <p role="alert">{profileError || 'Profil indisponible.'}</p>
      <button className="btn-secondary mt-4" onClick={() => void refreshProfile()}>Réessayer</button>
    </section>
  );
  if (requireRole === 'admin' && profile.role !== 'admin') return <Navigate to="/" replace />;
  return <>{children}</>;
}
