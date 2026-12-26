import { Link } from 'react-router-dom';
import ExampleRun from '../components/ExampleRun';
import Logo from '../components/ui/Logo';
import ThemeToggle from '../components/ui/ThemeToggle';
import { buttonStyle } from '../components/ui/styles';
import { useAuth } from '../contexts/auth';
import { useTitle } from '../lib/hooks';
import { REPO_URL } from '../lib/paths';

const steps = [
  { title: 'Upload a file', text: 'Use a CSV or Excel file of up to 50 MB. You see its rows and columns, and questions that fit your data.' },
  { title: 'Ask a question', text: 'Write it as you would ask a colleague. Follow-ups such as "now only for March" work too.' },
  { title: 'The agent writes and runs code', text: 'It plans the analysis, writes Python and runs it on your full table, not on a sample.' },
  { title: 'It checks the result', text: 'Errors and wrong filters go back to be fixed, up to four attempts. If no result holds up, it says so and does not guess.' },
];

const safety = [
  { title: 'Code runs in a sandbox', text: 'Each script runs on a separate cloud machine without internet access and is stopped after 60 seconds. It cannot reach the DataPilot server.' },
  { title: 'Your files stay in your account', text: 'Other users cannot open your files or chats. When you delete a chat, its file and charts are deleted from the DataPilot server too.' },
  { title: 'What leaves the server', text: 'The file is copied to the sandbox (E2B). Column names, a few sample rows and results go to Google Gemini, which writes the code. Do not upload confidential data.' },
];

export default function LandingPage() {
  useTitle();
  const signedIn = useAuth().status === 'signedIn';
  const section = 'max-w-6xl mx-auto px-5 sm:px-8';

  return (
    <>
      <header className={`${section} h-16 flex items-center justify-between gap-3`}>
        <Logo />
        <div className="flex items-center gap-1">
          <ThemeToggle />
          {!signedIn && <Link to="/signin" className={buttonStyle('ghost', 'sm')}>Sign in</Link>}
        </div>
      </header>

      <main>
        <section className={`${section} pt-10 pb-16 sm:pt-16 sm:pb-24 grid gap-12 lg:grid-cols-[1fr_1.05fr] lg:gap-16 items-center`}>
          <div>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">Ask your spreadsheet a question. See how it got the answer.</h1>
            <p className="mt-5 text-lg text-muted max-w-xl">
              DataPilot AI writes Python code for your question, runs it on your data, checks the result and explains it in simple English.
            </p>
            <Link to={signedIn ? '/dashboard' : '/signup'} className={buttonStyle('primary', 'md', 'mt-8')}>
              {signedIn ? 'Open your chats' : 'Create an account'}
            </Link>
          </div>
          <ExampleRun />
        </section>

        <section className="bg-surface border-y border-line">
          <div className={`${section} py-16 sm:py-20`}>
            <h2 className="text-xl font-semibold">How it works</h2>
            <ol className="mt-8 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
              {steps.map((step, index) => (
                <li key={step.title}>
                  <span className="text-lg font-semibold text-link">{index + 1}</span>
                  <h3 className="mt-1 font-semibold">{step.title}</h3>
                  <p className="mt-1.5 text-sm text-muted">{step.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className={`${section} py-16 sm:py-20 grid gap-8 lg:grid-cols-[1fr_2fr] lg:gap-16`}>
          <div>
            <h2 className="text-xl font-semibold">Safety and your data</h2>
            <p className="mt-2 text-muted">Where your file goes and who can open it.</p>
          </div>
          <dl className="divide-y divide-line border-y border-line">
            {safety.map((item) => (
              <div key={item.title} className="py-5 grid gap-1.5 sm:grid-cols-[13rem_1fr] sm:gap-6">
                <dt className="font-semibold">{item.title}</dt>
                <dd className="text-muted">{item.text}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className={`${section} py-8 flex flex-wrap items-center justify-between gap-4 text-sm text-muted`}>
          <span>DataPilot AI is an open-source project by Puneeth.</span>
          <a href={REPO_URL} target="_blank" rel="noreferrer" className="font-medium text-link underline underline-offset-2">Source code on GitHub</a>
        </div>
      </footer>
    </>
  );
}
