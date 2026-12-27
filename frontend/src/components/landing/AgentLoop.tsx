import { Code, ListChecks, MessageSquareText, Play, ScanSearch } from 'lucide-react';

const stations = [
  { icon: ListChecks, title: 'Plan', text: 'Picks the columns, filters and calculation. If the question is unclear, it asks you first.' },
  { icon: Code, title: 'Write code', text: 'Writes a Python script for your question.' },
  { icon: Play, title: 'Run', text: 'Runs it on your full table, inside a sandbox.' },
  { icon: ScanSearch, title: 'Check', text: 'Did it run? Is there a result? Are the columns, filters and calculation right?' },
  { icon: MessageSquareText, title: 'Explain', text: 'Writes the answer in plain English, with the numbers from the result.' },
];

/**
 * The agent as a line with five stations, and a loop from Check back to Write code.
 * All five have the same size, so the loop can be placed with percentages: across on large screens, down on phones.
 */
export default function AgentLoop() {
  return (
    <div className="lg:pt-20">
      <div className="relative pl-9 lg:pl-0">
        {/* The line */}
        <div aria-hidden="true" className="absolute bg-accent left-[3.4375rem] top-5 bottom-[calc(20%-1.25rem)] w-0.5 lg:left-8 lg:right-[calc(20%-2rem)] lg:top-[1.90625rem] lg:bottom-auto lg:w-auto lg:h-[3px]" />

        {/* The loop: from the fourth station back to the second */}
        <div aria-hidden="true" className="absolute border-amber left-1.5 w-7.5 top-[calc(20%+1.25rem)] h-[40%] border-l-2 border-y-2 rounded-l-xl lg:left-[calc(20%+2rem)] lg:w-[40%] lg:-top-16 lg:h-16 lg:border-x-3 lg:border-t-3 lg:border-b-0 lg:rounded-b-none lg:rounded-t-xl">
          <svg viewBox="0 0 12 12" className="absolute size-3 lg:size-4 text-amber -right-1 -top-[7px] lg:right-auto lg:-left-[9.5px] lg:top-auto lg:-bottom-0.5 lg:rotate-90">
            <path d="M1 1l10 5-10 5z" fill="currentColor" />
          </svg>
          <span className="hidden lg:block absolute left-1/2 top-0 -translate-1/2 px-4 py-1.5 rounded-full bg-warning-soft text-warning text-base font-medium whitespace-nowrap">Problem found: fix the code, up to 4 attempts</span>
        </div>

        <ol className="relative grid auto-rows-fr lg:grid-cols-5">
          {stations.map(({ icon: Icon, title, text }, index) => (
            <li key={title} className="flex gap-4 pb-6 lg:block lg:pb-0 lg:pr-7">
              <span className={`size-10 lg:size-16 shrink-0 grid place-items-center rounded-full border-2 lg:border-3 bg-surface ${index === 3 ? 'border-amber text-warning' : 'border-accent text-link'}`}>
                <Icon aria-hidden="true" className="size-4.5 lg:size-7" />
              </span>
              <div className="pt-1.5 lg:pt-5">
                <h3 className="font-display text-xl lg:text-2xl font-bold leading-tight">{title}</h3>
                <p className="mt-1.5 text-muted">{text}</p>
                {index === 3 && <p className="mt-1.5 font-medium text-warning lg:sr-only">Problem found: back to the code, up to 4 attempts.</p>}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
