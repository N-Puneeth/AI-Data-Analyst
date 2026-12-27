import type { ReactNode } from 'react';
import { FileCode, FileSpreadsheet, X } from 'lucide-react';
import { exampleCode, exampleRun } from '../../lib/example';
import { Code } from '../chat/Details';
import Steps from '../chat/Steps';

const finalCode = [...exampleCode.start, ...exampleCode.fixed, '', ...exampleCode.end].join('\n');
const blocked = ['The internet', 'API keys', 'The DataPilot server'];

/** Three large areas. The steps and the code panel are the same components as in a chat. */
export default function Features() {
  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <article className="lg:col-span-12 grid gap-8 lg:grid-cols-2 lg:gap-16 items-center p-6 sm:p-10 lg:p-14 rounded-xl bg-surface border border-line">
        <Text title="Fixes its own errors" size="text-title">
          When a script fails or uses the wrong filter, the agent reads the problem, changes the code and runs it again. You see every step while it happens.
        </Text>
        <div className="sm:p-7 sm:rounded-lg sm:bg-canvas sm:border sm:border-line">
          <p className="mb-5 px-4 py-3 rounded-lg bg-sunken font-medium">{exampleRun.question}</p>
          <Steps steps={exampleRun.steps} />
        </div>
      </article>

      <article className="lg:col-span-7 min-w-0 p-6 sm:p-10 rounded-xl bg-sunken">
        <Text title="Shows its code">Every calculated answer comes with the Python that produced it, and its output. Read it, copy it, run it yourself.</Text>
        <div className="mt-8 border border-line rounded-md bg-surface">
          <Code code={finalCode} output={exampleCode.output} open />
        </div>
      </article>

      <article className="lg:col-span-5 min-w-0 p-6 sm:p-10 rounded-xl on-ink flex flex-col">
        <Text title="Runs in a safe sandbox">Scripts run on a separate cloud machine, not on our server. Each one is stopped after 60 seconds.</Text>
        <div className="mt-8 p-5 sm:p-6 rounded-lg border-2 border-link bg-surface">
          <p className="font-medium text-link">Inside the sandbox</p>
          <ul className="mt-4 space-y-3">
            <li className="flex items-center gap-3"><FileSpreadsheet aria-hidden="true" className="size-5 text-muted" />A copy of your file</li>
            <li className="flex items-center gap-3"><FileCode aria-hidden="true" className="size-5 text-muted" />The script</li>
          </ul>
          <div className="mt-5 pt-5 border-t border-line"><Steps steps={[exampleRun.steps[4]]} /></div>
        </div>
        <ul aria-label="What a script cannot reach" className="mt-4 flex-1 flex flex-col divide-y divide-line">
          {blocked.map((name) => (
            <li key={name} className="flex-1 min-h-12 flex items-center justify-between gap-4">
              {name}<span className="flex items-center gap-1.5 text-sm text-muted"><X aria-hidden="true" className="size-4" />No access</span>
            </li>
          ))}
        </ul>
      </article>
    </div>
  );
}

function Text({ title, size = 'text-2xl tracking-tight', children }: { title: string; size?: string; children: ReactNode }) {
  return (
    <div>
      <h3 className={`font-display font-bold ${size}`}>{title}</h3>
      <p className="mt-3 text-lg text-muted text-pretty max-w-lg">{children}</p>
    </div>
  );
}
