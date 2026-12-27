import type { ReactNode } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import AgentLoop from '../components/landing/AgentLoop';
import BeforeAfter from '../components/landing/BeforeAfter';
import Features from '../components/landing/Features';
import ProductWindow from '../components/landing/ProductWindow';
import Logo from '../components/ui/Logo';
import ThemeToggle from '../components/ui/ThemeToggle';
import { buttonStyle } from '../components/ui/styles';
import { useAuth } from '../contexts/auth';
import { useTitle } from '../lib/hooks';
import { REPO_URL } from '../lib/paths';

const places = [
  { name: 'DataPilot server', gets: 'Your file, chats and charts', rule: 'Only your account can open them. Deleting a chat deletes its file and charts too.' },
  { name: 'Sandbox (E2B)', gets: 'A copy of your file, to run the code', rule: 'No internet access. It closes after 15 minutes without use.' },
  { name: 'Google Gemini', gets: 'Your questions, column names, sample values and results', rule: 'It writes the code. Do not upload confidential data.' },
];

const wide = 'max-w-7xl mx-auto px-5 sm:px-8';

export default function LandingPage() {
  useTitle();
  const signedIn = useAuth().status === 'signedIn';
  const start = signedIn ? { to: '/dashboard', label: 'Open your chats' } : { to: '/signup', label: 'Try it free' };

  return (
    <>
      <header className="relative z-10 on-ink bg-transparent">
        <div className={`${wide} h-18 flex items-center justify-between gap-3`}>
          <Logo />
          <div className="flex items-center gap-1">
            <ThemeToggle />
            {!signedIn && <Link to="/signin" className={buttonStyle('ghost', 'sm')}>Sign in</Link>}
          </div>
        </div>
      </header>

      <main>
        <section className="relative -mt-18 pt-18">
          {/* The blue area ends behind the product window */}
          <div aria-hidden="true" className="absolute inset-x-0 top-0 bottom-48 on-ink sheet-grid" />

          <div className="relative on-ink bg-transparent">
            <div className={`${wide} pt-10 pb-12 sm:pt-16 sm:pb-16 grid items-end gap-x-14 gap-y-8 xl:grid-cols-[1fr_22rem]`}>
              <h1 className="font-display text-hero font-bold">
                Ask your spreadsheet <Selected>anything.</Selected>
              </h1>
              <div>
                <p className="text-lg text-muted text-pretty max-w-xl">DataPilot writes the code, runs it on your file and fixes its own errors before it answers.</p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <Link to={start.to} className={buttonStyle('primary', 'lg')}>{start.label}</Link>
                  <a href={REPO_URL} target="_blank" rel="noreferrer" className={buttonStyle('secondary', 'lg', 'bg-transparent')}>View code on GitHub</a>
                </div>
              </div>
            </div>
          </div>

          <div className={`relative ${wide}`}><ProductWindow /></div>
        </section>

        <section className={`${wide} py-20 sm:py-28`}>
          <Title>Messy rows in, one clear answer out</Title>
          <div className="mt-10 sm:mt-14"><BeforeAfter /></div>
        </section>

        <section className="bg-surface border-y border-line">
          <div className={`${wide} py-20 sm:py-28`}>
            <div className="grid items-end gap-x-14 gap-y-5 lg:grid-cols-[1fr_22rem]">
              <Title>It checks its work before you see it</Title>
              <p className="text-lg text-muted text-pretty">Still no reliable result after four attempts? Then it says so, and does not guess.</p>
            </div>
            <div className="mt-12 sm:mt-14"><AgentLoop /></div>
          </div>
        </section>

        <section className={`${wide} py-20 sm:py-28`}>
          <h2 className="sr-only">What makes it different</h2>
          <Features />
        </section>

        <section className={`${wide} pb-20 sm:pb-28`}>
          <Title>Where your data goes</Title>
          <dl className="mt-10 border-t-2 border-ink">
            {places.map((place) => (
              <div key={place.name} className="py-6 grid gap-1.5 border-b border-line md:grid-cols-[1fr_1.2fr_1.6fr] md:gap-8">
                <dt className="font-display text-lg font-bold">{place.name}</dt>
                <dd className="font-medium">{place.gets}</dd>
                <dd className="text-muted">{place.rule}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="bg-accent text-on-accent">
          <div className={`${wide} py-20 sm:py-24 grid items-end gap-8 lg:grid-cols-[1fr_auto]`}>
            <div>
              <h2 className="font-display text-hero font-bold">What would you ask?</h2>
              <p className="mt-5 text-lg text-pretty max-w-xl">Bring a CSV or Excel file of up to 50 MB, or start with the sample sales data from the example.</p>
            </div>
            <Link to={start.to} className="inline-flex items-center h-13 px-6 rounded-md bg-white text-accent font-medium justify-self-start hover:opacity-90 focus-visible:outline-white">{start.label}</Link>
          </div>
        </section>
      </main>

      <footer className={`${wide} py-8 flex flex-wrap items-center justify-between gap-4 text-sm text-muted`}>
        <span>DataPilot AI is an open-source project by Puneeth.</span>
        <a href={REPO_URL} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-link underline underline-offset-2">Source code on GitHub<ArrowUpRight aria-hidden="true" className="size-4" /></a>
      </footer>
    </>
  );
}

function Title({ children }: { children: ReactNode }) {
  return <h2 className="font-display text-title font-bold">{children}</h2>;
}

/** Looks like a selected cell in a spreadsheet. */
function Selected({ children }: { children: ReactNode }) {
  return (
    <span className="relative inline-block mt-[0.1em] px-[0.12em] -ml-[0.04em] pt-[0.02em] pb-[0.1em] outline-3 -outline-offset-3 outline-link bg-link/10">
      {children}
      <span aria-hidden="true" className="absolute -right-1.5 -bottom-1.5 size-3 bg-link border-2 border-canvas" />
    </span>
  );
}
