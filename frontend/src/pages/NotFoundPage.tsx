import { Link, useLocation } from 'react-router-dom';
import StatusPage from '../components/StatusPage';
import { buttonStyle } from '../components/ui/styles';
import { useAuth } from '../contexts/auth';
import { useTitle } from '../lib/hooks';

export default function NotFoundPage() {
  useTitle('Page not found');
  const { pathname } = useLocation();
  const signedIn = useAuth().status === 'signedIn';
  return (
    <StatusPage title="This page does not exist">
      <p className="text-muted">
        There is nothing at <span className="text-ink break-all">{pathname}</span>. The address may have a typing mistake.
      </p>
      <Link to={signedIn ? '/dashboard' : '/'} className={buttonStyle()}>{signedIn ? 'Go to your chats' : 'Go to the start page'}</Link>
    </StatusPage>
  );
}
