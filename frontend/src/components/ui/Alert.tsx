import type { ReactNode } from 'react';
import { CircleAlert, CircleCheck, Info, TriangleAlert } from 'lucide-react';

const kinds = {
  info: { style: 'bg-accent-soft', icon: <Info className="text-link" /> },
  success: { style: 'bg-success-soft', icon: <CircleCheck className="text-success" /> },
  warning: { style: 'bg-warning-soft', icon: <TriangleAlert className="text-warning" /> },
  error: { style: 'bg-danger-soft', icon: <CircleAlert className="text-danger" /> },
};

interface Props {
  kind?: keyof typeof kinds;
  children: ReactNode;
  action?: ReactNode;
}

export default function Alert({ kind = 'info', children, action }: Props) {
  return (
    <div
      role={kind === 'error' ? 'alert' : 'status'}
      className={`flex flex-wrap items-center gap-x-4 gap-y-2 rounded-md px-3.5 py-3 text-sm text-ink ${kinds[kind].style}`}
    >
      <div className="flex flex-1 basis-56 items-start gap-2.5 min-w-0 break-words [&>svg]:size-4.5 [&>svg]:mt-px [&>svg]:shrink-0">
        {kinds[kind].icon}
        <div className="min-w-0">{children}</div>
      </div>
      {action}
    </div>
  );
}
