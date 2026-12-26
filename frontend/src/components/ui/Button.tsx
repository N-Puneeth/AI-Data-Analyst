import type { ComponentProps } from 'react';
import Spinner from './Spinner';
import { buttonStyle, type Size, type Variant } from './styles';

interface Props extends ComponentProps<'button'> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}

export default function Button({ variant, size, loading, disabled, className, children, type = 'button', ...rest }: Props) {
  return (
    <button type={type} disabled={disabled || loading} aria-busy={loading || undefined} className={buttonStyle(variant, size, className)} {...rest}>
      {loading && <Spinner />}
      {children}
    </button>
  );
}
