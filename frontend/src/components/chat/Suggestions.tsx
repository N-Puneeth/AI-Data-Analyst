import { ArrowRight } from 'lucide-react';
import { suggestQuestions } from '../../lib/suggestions';
import type { Dataset } from '../../types';

interface Props {
  dataset?: Dataset;
  disabled: boolean;
  onAsk: (question: string) => void;
}

export default function Suggestions({ dataset, disabled, onAsk }: Props) {
  return (
    <div className="my-auto py-6">
      <h2 className="text-xl font-semibold break-words">{dataset ? `${dataset.name} is ready` : 'Your file is ready'}</h2>
      <p className="mt-1.5 text-muted">Ask your own question below, or start with one of these.</p>
      <ul className="mt-6 border border-line rounded-lg bg-surface divide-y divide-line overflow-hidden">
        {suggestQuestions(dataset?.columns ?? []).map((question) => (
          <li key={question}>
            <button
              type="button"
              disabled={disabled}
              onClick={() => onAsk(question)}
              className="group w-full flex items-center justify-between gap-4 px-4 py-3.5 text-left hover:bg-sunken disabled:opacity-55 disabled:cursor-not-allowed focus-visible:-outline-offset-2"
            >
              <span className="min-w-0 break-words">{question}</span>
              <ArrowRight aria-hidden="true" className="size-4 shrink-0 text-muted group-hover:text-link" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
