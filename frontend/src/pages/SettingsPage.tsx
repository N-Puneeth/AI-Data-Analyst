import { useState, type FormEvent, type ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import PasswordRules from '../components/PasswordRules';
import Alert from '../components/ui/Alert';
import Button from '../components/ui/Button';
import Card from '../components/ui/Card';
import Input from '../components/ui/Input';
import Logo from '../components/ui/Logo';
import PasswordInput from '../components/ui/PasswordInput';
import { buttonStyle } from '../components/ui/styles';
import { useToast } from '../components/ui/toast';
import { useAuth } from '../contexts/auth';
import { parseDate } from '../lib/dates';
import { useTitle } from '../lib/hooks';
import { setTheme, useTheme, type ThemeChoice } from '../lib/theme';
import { useFieldErrors } from '../lib/useFieldErrors';
import { confirmError, newPasswordError } from '../lib/validation';
import { authApi } from '../services/api';
import { toApiError } from '../services/errors';

export default function SettingsPage() {
  useTitle('Settings');
  const { signOut } = useAuth();
  return (
    <>
      <header className="bg-surface border-b border-line">
        <div className="max-w-4xl mx-auto px-5 h-16 flex items-center justify-between gap-3">
          <Logo to="/dashboard" />
          <Link to="/dashboard" className={buttonStyle('ghost', 'sm')}><ArrowLeft className="size-4" />Back to chats</Link>
        </div>
      </header>
      <main className="max-w-4xl mx-auto px-5 py-10">
        <h1 className="text-xl font-semibold mb-8">Settings</h1>
        <div className="space-y-6">
          <Section title="Profile" text="Your name is shown only to you."><ProfileForm /></Section>
          <Section title="Password" text="You stay signed in after the change."><PasswordForm /></Section>
          <Section title="Theme" text="Saved in this browser."><ThemePicker /></Section>
          <Section title="Sign out" text="Your chats stay saved in your account.">
            <Button variant="secondary" onClick={signOut}>Sign out</Button>
          </Section>
        </div>
      </main>
    </>
  );
}

function Section({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <Card>
      <section className="grid gap-5 md:grid-cols-[14rem_1fr] md:gap-8">
        <div>
          <h2 className="font-semibold">{title}</h2>
          <p className="mt-1 text-sm text-muted">{text}</p>
        </div>
        <div className="max-w-md w-full">{children}</div>
      </section>
    </Card>
  );
}

function ProfileForm() {
  const { user, setUser } = useAuth();
  const showToast = useToast();
  const [name, setName] = useState(user?.name ?? '');
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState('');

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setProblem('');
    try {
      setUser(await authApi.updateProfile({ name: name.trim() }));
      showToast('Profile saved');
    } catch (error) {
      setProblem(toApiError(error).message);
    } finally {
      setPending(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {problem && <Alert kind="error">{problem}</Alert>}
      <Input label="Name" autoComplete="name" maxLength={100} value={name} onChange={(e) => setName(e.target.value)} />
      <div>
        <p className="text-sm font-medium">Email</p>
        <p className="mt-1.5 break-all">{user?.email}</p>
        {user && <p className="mt-1 text-sm text-muted">Account created on {parseDate(user.created_at).toLocaleDateString(undefined, { dateStyle: 'long' })}</p>}
      </div>
      <Button type="submit" loading={pending}>Save profile</Button>
    </form>
  );
}

function PasswordForm() {
  const showToast = useToast();
  const { user } = useAuth();
  const empty = { current: '', password: '', confirm: '' };
  const [form, setForm] = useState(empty);
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState('');
  const { errors, check, clear, formRef } = useFieldErrors();

  const field = (name: keyof typeof form) => ({
    name,
    value: form[name],
    error: errors[name],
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
      current: form.current ? undefined : 'Enter your current password.',
      password: newPasswordError(form.password),
      confirm: confirmError(form.password, form.confirm),
    });
    if (!isValid) return;

    setPending(true);
    try {
      await authApi.changePassword({ current_password: form.current, new_password: form.password, new_password_confirm: form.confirm });
      setForm(empty);
      showToast('Password changed');
    } catch (error) {
      const { status, message } = toApiError(error);
      if (status === 400) check({ current: 'This is not your current password.' });
      else setProblem(message);
    } finally {
      setPending(false);
    }
  };

  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate className="space-y-5">
      {problem && <Alert kind="error">{problem}</Alert>}
      {/* Tells password managers which account this password belongs to */}
      <input type="text" autoComplete="username" value={user?.email ?? ''} readOnly hidden />
      <PasswordInput label="Current password" autoComplete="current-password" {...field('current')} />
      <PasswordInput label="New password" autoComplete="new-password" hint={<PasswordRules password={form.password} />} {...field('password')} />
      <PasswordInput label="Confirm new password" autoComplete="new-password" {...field('confirm')} />
      <Button type="submit" loading={pending}>Change password</Button>
    </form>
  );
}

function ThemePicker() {
  const { choice } = useTheme();
  const options: { value: ThemeChoice; label: string }[] = [
    { value: 'system', label: 'Same as system' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' },
  ];
  return (
    <fieldset className="space-y-1">
      <legend className="sr-only">Theme</legend>
      {options.map((option) => (
        <label key={option.value} className="flex items-center gap-3 h-9 cursor-pointer">
          <input type="radio" name="theme" checked={choice === option.value} onChange={() => setTheme(option.value)} className="size-4.5 accent-accent" />
          {option.label}
        </label>
      ))}
    </fieldset>
  );
}
