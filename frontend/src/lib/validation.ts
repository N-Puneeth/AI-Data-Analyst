/** The same rules as in backend/app/auth/schemas.py */
export const passwordRules = [
  { label: 'At least 8 characters', test: (password: string) => [...password].length >= 8 },
  { label: 'At least one letter', test: (password: string) => /\p{L}/u.test(password) },
  { label: 'At least one number', test: (password: string) => /\d/.test(password) },
];

export function emailError(email: string): string | undefined {
  if (!email.trim()) return 'Enter your email address.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return 'Enter a full email address, like name@example.com.';
}

export function newPasswordError(password: string): string | undefined {
  if (!password) return 'Enter a password.';
  if (!passwordRules.every((rule) => rule.test(password))) return 'This password does not meet all the rules below.';
}

export function confirmError(password: string, confirm: string): string | undefined {
  if (!confirm) return 'Enter the password again.';
  if (password !== confirm) return 'The two passwords are different.';
}
