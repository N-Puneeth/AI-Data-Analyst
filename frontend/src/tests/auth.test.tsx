import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { AxiosAdapter, InternalAxiosRequestConfig } from 'axios';
import { AxiosError } from 'axios';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { beforeAll, beforeEach, expect, test, vi } from 'vitest';
import { AppRoutes } from '../App';
import AuthProvider from '../contexts/AuthProvider';
import { safeNextPath } from '../lib/paths';
import { api } from '../services/api';

// A fake server: the tests use the real pages, routes and API code
type Reply = [status: number, body?: unknown];
let server: Record<string, (body: string) => Reply | Promise<Reply>>;
let requests: { path: string; body: string }[];

const user = { id: 1, name: 'Asha', email: 'asha@example.com', is_active: true, created_at: '2026-01-01T00:00:00' };

const fakeServer: AxiosAdapter = async (config: InternalAxiosRequestConfig) => {
  const path = `${config.method} ${config.url}`;
  const body = String(config.data ?? '');
  requests.push({ path, body });
  const [status, data] = await (server[path]?.(body) ?? [404, { detail: 'Not found' }]);
  const response = { status, data, statusText: '', headers: {}, config };
  if (status >= 400) throw new AxiosError('failed', undefined, config, undefined, response);
  return response;
};

// Load the lazy pages once, so that no test waits for them
beforeAll(() => Promise.all([
  import('../pages/SignInPage'), import('../pages/SignUpPage'), import('../pages/Dashboard'), import('../pages/SettingsPage'),
]), 60_000);

beforeEach(() => {
  requests = [];
  server = {
    'post /auth/login': (body) => body.includes('password=Right123')
      ? [200, { access_token: 'token', user }]
      : [401, { detail: 'Incorrect email or password.' }],
    'post /auth/register': () => [201, { access_token: 'unused', user }],
    'get /auth/me': () => [200, user],
    'get /sessions': () => [200, []],
    'get /datasets': () => [200, []],
  };
  api.defaults.adapter = fakeServer;
});

function Address() {
  const { pathname, search } = useLocation();
  return <output data-testid="address">{pathname + search}</output>;
}
const address = () => screen.getByTestId('address').textContent;

function open(path: string) {
  render(<AuthProvider><MemoryRouter initialEntries={[path]}><AppRoutes /><Address /></MemoryRouter></AuthProvider>);
  return userEvent.setup({ delay: null });
}

const email = () => screen.findByLabelText('Email');
const password = () => screen.getByLabelText('Password');

// ---------- Sign in ----------

test('sign in opens the page the user wanted', async () => {
  const keys = open('/settings');
  await keys.type(await email(), ' Asha@Example.com ');
  expect(address()).toBe('/signin?next=%2Fsettings');
  await keys.type(password(), 'Right123{Enter}');
  await screen.findByRole('heading', { name: 'Settings' }, { timeout: 5000 });
  expect(address()).toBe('/settings');
  expect(requests[0].body).toContain('username=asha%40example.com');
});

test('a wrong login shows one message and moves the focus', async () => {
  const keys = open('/signin');
  await keys.type(await email(), 'asha@example.com');
  await keys.type(password(), 'Wrong123{Enter}');
  await screen.findByText('Incorrect email or password.');
  expect(password()).toHaveFocus();
  expect(password()).toHaveAccessibleDescription('Incorrect email or password.');
  expect(address()).toBe('/signin'); // a failed login is not an expired session
});

test('empty fields are explained without a request', async () => {
  const keys = open('/signin');
  await email();
  await keys.click(screen.getByRole('button', { name: 'Sign in' }));
  expect(await email()).toHaveFocus();
  expect(screen.getByText('Enter your email address.')).toBeInTheDocument();
  expect(screen.getByText('Enter your password.')).toBeInTheDocument();
  expect(requests).toEqual([]);
});

test('a double submit sends one request', async () => {
  let answer: (reply: Reply) => void = () => {};
  server['post /auth/login'] = () => new Promise((resolve) => { answer = resolve; });
  const keys = open('/signin');
  await keys.type(await email(), 'asha@example.com');
  await keys.type(password(), 'Right123{Enter}{Enter}');
  expect(requests).toHaveLength(1);
  answer([200, { access_token: 'token', user }]);
  await waitFor(() => expect(address()).toBe('/dashboard'));
});

test('a slow server is explained after 5 seconds', async () => {
  open('/signin');
  await email();
  vi.useFakeTimers({ shouldAdvanceTime: true });
  try {
    server['post /auth/login'] = () => new Promise(() => {});
    const keys = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await keys.type(await email(), 'asha@example.com');
    await keys.type(password(), 'Right123{Enter}');
    expect(screen.queryByText(/starting up/)).not.toBeInTheDocument();
    await vi.advanceTimersByTimeAsync(5100);
    expect(await screen.findByText(/starting up/)).toBeInTheDocument();
  } finally {
    vi.useRealTimers();
  }
});

test('/auth leads to sign in', async () => {
  open('/auth');
  await email();
  expect(address()).toBe('/signin');
});

test.each([
  ['/settings', '/settings'], ['/dashboard?chat=3', '/dashboard?chat=3'], [null, '/dashboard'],
  ['https://evil.com', '/dashboard'], ['//evil.com', '/dashboard'], ['/\\evil.com', '/dashboard'],
  ['javascript:alert(1)', '/dashboard'], ['/signin?next=/signin', '/dashboard'],
])('next=%s opens %s', (next, expected) => {
  expect(safeNextPath(next)).toBe(expected);
});

// ---------- Sign up ----------

test('password rules update while typing', async () => {
  const keys = open('/signup');
  await email();
  const rule = (name: string) => screen.getByText(name).closest('li');
  await keys.type(password(), 'abcdefgh');
  expect(rule('At least 8 characters')).toHaveTextContent('(done)');
  expect(rule('At least one letter')).toHaveTextContent('(done)');
  expect(rule('At least one number')).toHaveTextContent('(not yet)');
  await keys.type(password(), '1');
  expect(rule('At least one number')).toHaveTextContent('(done)');
});

test('sign up checks every field and focuses the first error', async () => {
  const keys = open('/signup');
  await keys.type(await email(), 'asha@example');
  await keys.type(password(), 'short');
  await keys.type(screen.getByLabelText('Confirm password'), 'other{Enter}');
  expect(await email()).toHaveFocus();
  expect(screen.getByText(/Enter a full email address/)).toBeInTheDocument();
  expect(screen.getByText(/does not meet all the rules/)).toBeInTheDocument();
  expect(screen.getByText('The two passwords are different.')).toBeInTheDocument();
  expect(requests).toEqual([]);
});

async function fillSignUp(keys: ReturnType<typeof userEvent.setup>) {
  await keys.type(await email(), 'asha@example.com');
  await keys.type(password(), 'Right123');
  await keys.type(screen.getByLabelText('Confirm password'), 'Right123{Enter}');
}

test('after sign up the email is filled in on the sign-in page', async () => {
  const keys = open('/signup?next=%2Fsettings');
  await fillSignUp(keys);
  await screen.findByText('Your account is ready. Sign in to start.');
  expect(await email()).toHaveValue('asha@example.com');
  expect(address()).toBe('/signin?next=%2Fsettings');
  expect(localStorage.getItem('token')).toBeNull();
});

test('an email that is already used is shown under the email field', async () => {
  server['post /auth/register'] = () => [400, { detail: 'A user with this email already exists.' }];
  const keys = open('/signup');
  await fillSignUp(keys);
  await waitFor(async () => expect(await email()).toHaveAccessibleDescription(/already exists/));
  expect(await email()).toHaveFocus();
});

// ---------- Protected pages and expired sessions ----------

test('a signed-out user cannot open the dashboard', async () => {
  open('/dashboard');
  await email();
  expect(address()).toBe('/signin?next=%2Fdashboard');
  expect(screen.queryByText(/session has expired/)).not.toBeInTheDocument();
});

test('an expired session is explained, and the user comes back to the same page', async () => {
  localStorage.setItem('token', 'old');
  server['get /auth/me'] = () => [401, { detail: 'Invalid or expired token.' }];
  const keys = open('/settings');
  await screen.findByText(/session has expired/);
  expect(localStorage.getItem('token')).toBeNull();
  await keys.type(await email(), 'asha@example.com');
  await keys.type(password(), 'Right123{Enter}');
  await waitFor(() => expect(address()).toBe('/settings'));
});

test('a session that expires while the app is open leads to sign in', async () => {
  localStorage.setItem('token', 'old');
  server['get /sessions'] = () => [401, { detail: 'Invalid or expired token.' }];
  open('/dashboard?chat=3');
  await screen.findByText(/session has expired/);
  expect(address()).toBe('/signin?next=%2Fdashboard%3Fchat%3D3&reason=expired');
});

test('an unreachable server does not sign the user out', async () => {
  localStorage.setItem('token', 'good');
  server['get /auth/me'] = () => [503];
  const keys = open('/settings');
  await screen.findByText('Could not reach the server');
  expect(localStorage.getItem('token')).toBe('good');
  server['get /auth/me'] = () => [200, user];
  await keys.click(screen.getByRole('button', { name: 'Try again' }));
  await screen.findByRole('heading', { name: 'Settings' });
});
