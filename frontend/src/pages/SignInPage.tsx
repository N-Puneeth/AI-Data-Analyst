import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout';
import StartingUp from '../components/StartingUp';
import Alert from '../components/ui/Alert';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import PasswordInput from '../components/ui/PasswordInput';
import { useAuth } from '../contexts/auth';
import { useTitle } from '../lib/hooks';
import { safeNextPath, withNext } from '../lib/paths';
import { useFieldErrors } from '../lib/useFieldErrors';
import { emailError } from '../lib/validation';
import { toApiError } from '../services/errors';

export default function SignInPage() {
  useTitle('Sign in');
  const { status, signIn } = useAuth();
  const [params] = useSearchParams();
  const newAccountEmail: string | undefined = useLocation().state?.newAccountEmail;

  const [email, setEmail] = useState(newAccountEmail ?? '');
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState('');
  const { errors, check, clear, formRef } = useFieldErrors();

  // Also runs right after a successful sign in
  if (status === 'signedIn') return <Navigate to={safeNextPath(params.get('next'))} replace />;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (pending) return;
    setProblem('');
    if (!check({ email: emailError(email), password: password ? undefined : 'Enter your password.' })) return;

    setPending(true);
    try {
      await signIn(email.trim().toLowerCase(), password); // the server stores emails in lower case
    } catch (error) {
      const { status: code, message } = toApiError(error);
      setPending(false);
      if (code === 401) check({ password: 'Incorrect email or password.' });
      else setProblem(message);
    }
  };

  return (
    <AuthLayout title="Sign in" intro="Continue with your data and earlier chats.">
      <form ref={formRef} onSubmit={handleSubmit} noValidate className="space-y-5">
        {newAccountEmail && <Alert kind="success">Your account is ready. Sign in to start.</Alert>}
        {params.get('reason') === 'expired' && !newAccountEmail && (
          <Alert kind="warning">Your session has expired, so you were signed out. Sign in again to continue.</Alert>
        )}
        {problem && <Alert kind="error">{problem}</Alert>}

        <Input
          label="Email" type="email" name="email" autoComplete="email"
          value={email} error={errors.email} readOnly={pending}
          onChange={(e) => { setEmail(e.target.value); clear('email'); }}
        />
        <PasswordInput
          label="Password" name="password" autoComplete="current-password"
          value={password} error={errors.password} readOnly={pending}
          onChange={(e) => { setPassword(e.target.value); clear('password'); }}
        />
        <Button type="submit" loading={pending} className="w-full">{pending ? 'Signing in' : 'Sign in'}</Button>
        <StartingUp pending={pending} />
      </form>
      <p className="mt-7 text-sm text-muted">
        No account yet?{' '}
        <Link to={withNext('/signup', params.get('next'))} className="font-medium text-link underline underline-offset-2">Create an account</Link>
      </p>
    </AuthLayout>
  );
}
