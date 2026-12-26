import { Link } from 'react-router-dom';

export default function Logo({ to = '/' }: { to?: string }) {
  return (
    <Link to={to} className="inline-flex items-center gap-2.5 rounded-sm font-semibold whitespace-nowrap">
      <svg viewBox="0 0 32 32" aria-hidden="true" className="size-7 shrink-0">
        <rect width="32" height="32" rx="7" className="fill-accent" />
        <path d="M7 22l6-7 5 4 7-10" fill="none" className="stroke-on-accent" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="25" cy="9" r="2.75" className="fill-on-accent" />
      </svg>
      DataPilot AI
    </Link>
  );
}
