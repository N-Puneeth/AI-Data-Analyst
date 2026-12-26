import { CircleCheck, TriangleAlert } from 'lucide-react';
import Spinner from '../ui/Spinner';
import type { AgentStep } from '../../types';

export default function Steps({ steps }: { steps: AgentStep[] }) {
  return (
    <ol className="space-y-2 text-sm">
      {steps.map((step) => (
        <li key={step.id} className="flex items-start gap-2.5">
          <span className="mt-0.5 shrink-0">
            {step.status === 'running' && <Spinner className="size-4 text-link" />}
            {step.status === 'done' && <CircleCheck aria-hidden="true" className="size-4 text-success" />}
            {step.status === 'problem' && <TriangleAlert aria-hidden="true" className="size-4 text-warning" />}
          </span>
          <div className="min-w-0 break-words">
            <span className="font-medium">{step.title}</span>
            {step.status === 'problem' && <span className="sr-only"> (problem)</span>}
            {step.detail && (
              <p className={`whitespace-pre-line ${step.status === 'problem' ? 'text-warning' : 'text-muted'}`}>{step.detail}</p>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}
