import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/auth';
import { withNext } from '../lib/paths';
import PageLoading from './PageLoading';
import StatusPage from './StatusPage';
import Button from './ui/Button';

export default function ProtectedRoute({ children }: { children: ReactNode }) {
  const { status, sessionExpired, retry } = useAuth();
  const { pathname, search } = useLocation();

  if (status === 'loading') return <PageLoading />;
  if (status === 'unreachable') {
    return (
      <StatusPage title="Could not reach the server">
        <p className="text-muted">You are still signed in. Check your connection, or try again in a minute if the server is starting up.</p>
        <Button onClick={retry}>Try again</Button>
      </StatusPage>
    );
  }
  if (status === 'signedOut') {
    return <Navigate to={withNext('/signin', pathname + search) + (sessionExpired ? '&reason=expired' : '')} replace />;
  }
  return children;
}
