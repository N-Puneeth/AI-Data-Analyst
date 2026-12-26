import { Check, Circle } from 'lucide-react';
import { passwordRules } from '../lib/validation';

export default function PasswordRules({ password }: { password: string }) {
  return (
    <ul className="space-y-1" aria-label="Password rules">
      {passwordRules.map((rule) => {
        const met = rule.test(password);
        return (
          <li key={rule.label} className={`flex items-center gap-2 ${met ? 'text-success' : ''}`}>
            {met ? <Check aria-hidden="true" className="size-4" /> : <Circle aria-hidden="true" className="size-4 p-1" />}
            {rule.label}
            <span className="sr-only">{met ? '(done)' : '(not yet)'}</span>
          </li>
        );
      })}
    </ul>
  );
}
