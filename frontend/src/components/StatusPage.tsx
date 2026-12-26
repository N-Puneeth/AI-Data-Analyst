import type { ReactNode } from 'react';
import Logo from './ui/Logo';

/** A full page with one message, for loading, errors and 404. */
export default function StatusPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="min-h-dvh flex flex-col items-start justify-center gap-5 max-w-md mx-auto px-5 py-10">
      <Logo />
      <h1 className="text-xl font-semibold">{title}</h1>
      {children}
    </main>
  );
}
