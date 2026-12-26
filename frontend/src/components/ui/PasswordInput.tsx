import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import Input, { type InputProps } from './Input';
import { buttonStyle } from './styles';

export default function PasswordInput(props: Omit<InputProps, 'type' | 'action'>) {
  const [visible, setVisible] = useState(false);
  const label = `${visible ? 'Hide' : 'Show'} ${props.label.toLowerCase()}`;
  return (
    <Input
      {...props}
      type={visible ? 'text' : 'password'}
      autoCapitalize="none"
      spellCheck={false}
      action={
        <button type="button" onClick={() => setVisible(!visible)} aria-label={label} title={label} className={buttonStyle('ghost', 'icon')}>
          {visible ? <EyeOff className="size-4.5" /> : <Eye className="size-4.5" />}
        </button>
      }
    />
  );
}
