import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout';
import PasswordRules from '../components/PasswordRules';
import StartingUp from '../components/StartingUp';
import Alert from '../components/ui/Alert';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import PasswordInput from '../components/ui/PasswordInput';
import { useAuth } from '../contexts/auth';
import { useTitle } from '../lib/hooks';
import { safeNextPath, withNext } from '../lib/paths';
import { useFieldErrors } from '../lib/useFieldErrors';
import { confirmError, emailError, newPasswordError } from '../lib/validation';
import { authApi } from '../services/api';
import { toApiError } from '../services/errors';

export default function SignUpPage() {
  useTitle('Create an account');
  const { status } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();

  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState('');
  const { errors, check, clear, formRef } = useFieldErrors();

  if (status === 'signedIn') return <Navigate to={safeNextPath(params.get('next'))} replace />;

  const field = (name: keyof typeof form) => ({
    name,
    value: form[name],
    error: errors[name],
    readOnly: pending,
    onChange: (e: { target: { value: string } }) => {
      setForm({ ...form, [name]: e.target.value });
      clear(name);
    },
  });

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (pending) return;
    setProblem('');
    const isValid = check({
      email: emailError(form.email),
      password: newPasswordError(form.password),
      confirm: confirmError(form.password, form.confirm),
    });
    if (!isValid) return;

    setPending(true);
    try {
      const email = form.email.trim().toLowerCase();
      await authApi.register({ name: form.name.trim() || undefined, email, password: form.password, password_confirm: form.confirm });
      navigate(withNext('/signin', params.get('next')), { state: { newAccountEmail: email } });
    } catch (error) {
      const { status: code, message, fields } = toApiError(error);
      setPending(false);
      if (code === 400) check({ email: 'An account with this email already exists. Sign in, or use another email.' });
      else if (code === 422) {
        const known = { name: fields.name, email: fields.email, password: fields.password, confirm: fields.password_confirm };
        if (check(known)) setProblem(message);
      } else setProblem(message);
    }
  };

  return (
    <AuthLayout title="Create an account" intro="You need an account so that only you can open your files and chats.">
      <form ref={formRef} onSubmit={handleSubmit} noValidate className="space-y-5">
        {problem && <Alert kind="error">{problem}</Alert>}
        <Input label="Name (optional)" autoComplete="name" maxLength={100} {...field('name')} />
        <Input label="Email" type="email" autoComplete="email" {...field('email')} />
        <PasswordInput label="Password" autoComplete="new-password" hint={<PasswordRules password={form.password} />} {...field('password')} />
        <PasswordInput label="Confirm password" autoComplete="new-password" {...field('confirm')} />
        <Button type="submit" loading={pending} className="w-full">{pending ? 'Creating account' : 'Create account'}</Button>
        <StartingUp pending={pending} />
      </form>
      <p className="mt-7 text-sm text-muted">
        Already have an account?{' '}
        <Link to={withNext('/signin', params.get('next'))} className="font-medium text-link underline underline-offset-2">Sign in</Link>
      </p>
    </AuthLayout>
  );
}
