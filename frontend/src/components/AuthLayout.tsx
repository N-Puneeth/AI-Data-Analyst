import type { ReactNode } from 'react';
import ExampleRun from './ExampleRun';
import Logo from './ui/Logo';
import ThemeToggle from './ui/ThemeToggle';

/** The form, next to an example on large screens. On phones the top of the page is blue instead. */
export default function AuthLayout({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  return (
    <div className="min-h-dvh grid max-lg:grid-rows-[auto_1fr] lg:grid-cols-[1fr_1.15fr]">
      <main className="contents lg:flex lg:flex-col lg:bg-surface">
        <div className="max-lg:on-ink max-lg:sheet-grid px-5 sm:px-10 pb-9 lg:pb-0 lg:flex-1 lg:flex lg:flex-col">
          <header className="h-18 flex items-center justify-between">
            <Logo />
            <ThemeToggle />
          </header>
          <div className="w-full max-w-sm mx-auto mt-6 lg:mt-auto">
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">{title}</h1>
            <p className="mt-3 text-muted">{intro}</p>
          </div>
        </div>
        <div className="bg-surface px-5 sm:px-10 pt-8 pb-12 lg:flex-1">
          <div className="w-full max-w-sm mx-auto">{children}</div>
        </div>
      </main>
      <aside aria-label="Example of the product" className="hidden lg:flex flex-col justify-center on-ink sheet-grid px-10 xl:px-16 py-12">
        <div className="w-full max-w-xl mx-auto">
          <h2 className="mb-8 font-display text-title font-bold">When its code fails, it fixes it and tries again.</h2>
          <ExampleRun />
        </div>
      </aside>
    </div>
  );
}
