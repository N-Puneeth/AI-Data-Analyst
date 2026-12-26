import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { buttonStyle } from './styles';

const shapes = {
  small: 'm-auto w-[calc(100%-2rem)] max-w-md rounded-lg',
  large: 'm-auto w-[calc(100%-2rem)] max-w-5xl rounded-lg',
  drawer: 'm-0 h-dvh max-h-none w-72 max-w-[85vw]',
};

interface Props {
  title: string;
  onClose: () => void;
  children: ReactNode;
  shape?: keyof typeof shapes;
}

/**
 * Render it only while it is open. The native <dialog> keeps the focus inside,
 * closes with Escape and gives the focus back afterwards.
 */
export default function Dialog({ title, onClose, children, shape = 'small' }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      className={`bg-surface text-ink shadow-popover ${shapes[shape]}`}
    >
      {shape === 'drawer' ? (
        <div className="h-full flex flex-col">
          <h2 id={titleId} className="sr-only">{title}</h2>
          {children}
        </div>
      ) : (
        <div className="p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4 mb-3">
            <h2 id={titleId} className="text-lg font-semibold min-w-0 break-words">{title}</h2>
            <button type="button" onClick={onClose} aria-label="Close" className={buttonStyle('ghost', 'icon', '-mt-1 -mr-2 shrink-0')}>
              <X className="size-5" />
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}
