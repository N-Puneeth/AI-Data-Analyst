import type { ReactNode } from 'react';
import ExampleRun from './ExampleRun';
import Logo from './ui/Logo';
import ThemeToggle from './ui/ThemeToggle';

export default function AuthLayout({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  return (
    <div className="min-h-dvh grid lg:grid-cols-2">
      <div className="flex flex-col px-5 sm:px-10 py-5 bg-surface">
        <header className="flex items-center justify-between">
          <Logo />
          <ThemeToggle />
        </header>
        <main className="flex-1 flex flex-col justify-center w-full max-w-sm mx-auto py-10">
          <h1 className="text-xl font-semibold">{title}</h1>
          <p className="mt-1.5 mb-7 text-muted">{intro}</p>
          {children}
        </main>
      </div>
      <aside aria-label="Example of the product" className="hidden lg:flex flex-col justify-center border-l border-line px-10 xl:px-16 py-10">
        <div className="w-full max-w-lg mx-auto">
          <h2 className="mb-5 text-lg font-semibold">When its code fails, the agent fixes it and tries again.</h2>
          <ExampleRun />
        </div>
      </aside>
    </div>
  );
}
