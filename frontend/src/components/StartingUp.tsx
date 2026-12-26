import { useIsSlow } from '../lib/hooks';
import Alert from './ui/Alert';

/** Appears when the server needs more than 5 seconds. */
export default function StartingUp({ pending }: { pending: boolean }) {
  return useIsSlow(pending) ? (
    <Alert>The server is starting up. Free hosting can sleep when nobody uses it, so this may take up to a minute.</Alert>
  ) : null;
}
