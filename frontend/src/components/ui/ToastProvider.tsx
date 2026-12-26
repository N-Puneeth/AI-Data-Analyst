import { useCallback, useRef, useState, type ReactNode } from 'react';
import { CircleAlert, CircleCheck, X } from 'lucide-react';
import { ToastContext, type ShowToast } from './toast';
import { buttonStyle } from './styles';

interface Toast { id: number; message: string; kind: 'success' | 'error' }

export default function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(0);

  const remove = (id: number) => setToasts((all) => all.filter((toast) => toast.id !== id));

  const show = useCallback<ShowToast>((message, kind = 'success') => {
    const id = nextId.current++;
    setToasts((all) => [...all.slice(-2), { id, message, kind }]);
    setTimeout(() => remove(id), 6000);
  }, []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div role="status" aria-live="polite" className="no-print fixed z-30 inset-x-4 top-4 sm:left-auto sm:w-88 space-y-2 pointer-events-none">
        {toasts.map((toast) => (
          <div key={toast.id} className="pointer-events-auto flex items-center gap-2.5 pl-3.5 pr-1.5 py-1.5 bg-surface border border-line rounded-md shadow-popover text-sm">
            {toast.kind === 'success'
              ? <CircleCheck className="size-4.5 shrink-0 text-success" />
              : <CircleAlert className="size-4.5 shrink-0 text-danger" />}
            <span className="flex-1 min-w-0 break-words">{toast.message}</span>
            <button type="button" onClick={() => remove(toast.id)} aria-label="Dismiss" className={buttonStyle('ghost', 'icon', 'shrink-0')}>
              <X className="size-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
