import Spinner from './ui/Spinner';
import StartingUp from './StartingUp';

export default function PageLoading() {
  return (
    <main className="min-h-dvh flex flex-col items-center justify-center gap-5 px-5">
      <div role="status" className="flex items-center gap-3 text-muted"><Spinner className="size-5" /> Loading</div>
      <div className="max-w-sm"><StartingUp pending /></div>
    </main>
  );
}
