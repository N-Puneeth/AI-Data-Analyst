import { useId, type ComponentProps, type ReactNode } from 'react';
import { CircleAlert } from 'lucide-react';

export interface InputProps extends ComponentProps<'input'> {
  label: string;
  error?: string;
  hint?: ReactNode;
  /** A control inside the field, on the right */
  action?: ReactNode;
}

/** A text field with its label, hint and error connected for screen readers. */
export default function Input({ label, error, hint, action, className = '', ...rest }: InputProps) {
  const id = useId();
  const describedBy = [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(' ');

  return (
    <div>
      <label htmlFor={id} className="block mb-1.5 text-sm font-medium">{label}</label>
      <div className="relative">
        <input
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          className={`w-full h-11 px-3 ${action ? 'pr-12' : ''} rounded-md bg-surface border placeholder:text-muted disabled:bg-sunken disabled:text-muted ${error ? 'border-danger' : 'border-field'} ${className}`}
          {...rest}
        />
        {action && <div className="absolute inset-y-0 right-1 flex items-center">{action}</div>}
      </div>
      {error && (
        <p id={`${id}-error`} className="mt-1.5 flex items-start gap-1.5 text-sm text-danger">
          <CircleAlert aria-hidden="true" className="size-4 mt-0.5 shrink-0" />{error}
        </p>
      )}
      {hint && <div id={`${id}-hint`} className="mt-1.5 text-sm text-muted">{hint}</div>}
    </div>
  );
}
