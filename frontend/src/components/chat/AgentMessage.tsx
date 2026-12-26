import { useState } from 'react';
import { Check, ChevronRight, Copy } from 'lucide-react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { AgentRun, ConversationMessage } from '../../types';
import Alert from '../ui/Alert';
import Button from '../ui/Button';
import Charts from './Charts';
import Steps from './Steps';

const notes: Record<string, string> = {
  clarify: 'The agent needs one more detail',
  cannot_answer: 'This dataset cannot answer the question',
  gave_up: 'No reliable answer',
};

interface Props {
  chatId: number;
  message: ConversationMessage;
  onCheckAgain: () => void;
}

/** One reply: the answer first, then the charts, then how the agent got there. */
export default function AgentMessage({ chatId, message, onCheckAgain }: Props) {
  const { run, content, generated_code: code, execution_status: status } = message;

  if (status === 'running') {
    return <Steps steps={run?.steps ?? [{ id: 0, name: '', title: 'Starting', detail: '', status: 'running' }]} />;
  }

  return (
    <div className="space-y-5">
      {message.role === 'error' ? (
        <Alert kind="error" action={status === 'lost' && <Button variant="secondary" size="sm" onClick={onCheckAgain}>Check for the answer</Button>}>
          {content}
        </Alert>
      ) : (
        <div>
          {status && notes[status] && <p className="mb-1.5 text-sm font-medium text-warning">{notes[status]}</p>}
          {/* Messages from before the agent existed are plain program output */}
          {run ? <AnswerText text={content ?? ''} /> : <pre className="font-mono text-sm whitespace-pre-wrap break-words">{content}</pre>}
        </div>
      )}

      {!!message.chart_count && <Charts chatId={chatId} messageId={message.id} count={message.chart_count} />}

      {(run || code) && (
        <div className="border border-line rounded-md divide-y divide-line bg-surface">
          {run && run.steps.length > 0 && <Details summary="Agent steps" note={runNote(run, status)}><Steps steps={run.steps} /></Details>}
          {code && <Code code={code} output={run?.output} />}
        </div>
      )}
    </div>
  );
}

function runNote(run: AgentRun, status?: string | null) {
  const problems = run.attempts.filter((attempt) => attempt.problem).length;
  const fixed = status === 'success' && problems > 0 ? `fixed ${problems} ${problems === 1 ? 'problem' : 'problems'}, ` : '';
  const tokens = (run.input_tokens + run.output_tokens).toLocaleString();
  // Phones have room for one line only, so the token count is left out there
  return <>{fixed}{run.seconds} s<span className="max-sm:hidden">, {tokens} tokens</span></>;
}

function Details({ summary, note, children }: { summary: string; note?: React.ReactNode; children: React.ReactNode }) {
  return (
    <details className="group">
      <summary className="flex items-center gap-2 min-h-11 px-3.5 py-2 text-sm rounded-md list-none [&::-webkit-details-marker]:hidden">
        <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted transition-transform group-open:rotate-90" />
        <span className="font-medium whitespace-nowrap">{summary}</span>
        {note && <span className="ml-auto text-right text-muted tabular-nums">{note}</span>}
      </summary>
      <div className="px-3.5 pt-1 pb-4">{children}</div>
    </details>
  );
}

function Code({ code, output }: { code: string; output?: string }) {
  const lineCount = code.split('\n').length;
  return (
    <Details summary="Python code and output" note={lineCount === 1 ? '1 line' : `${lineCount} lines`}>
      <div className="flex items-center justify-between mb-1.5">
        <h3 className="text-sm text-muted">Code</h3>
        <CopyButton text={code} />
      </div>
      <pre tabIndex={0} aria-label="Python code" className="p-3.5 rounded-md bg-sunken font-mono text-xs overflow-x-auto">{code}</pre>
      {output && (
        <>
          <h3 className="mt-4 mb-1.5 text-sm text-muted">Output</h3>
          <pre tabIndex={0} aria-label="Program output" className="p-3.5 rounded-md bg-sunken font-mono text-xs overflow-x-auto max-h-96">{output}</pre>
        </>
      )}
    </Details>
  );
}

function CopyButton({ text }: { text: string }) {
  const [label, setLabel] = useState('Copy');

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setLabel('Copied');
    } catch {
      setLabel('Copying failed');
    }
    setTimeout(() => setLabel('Copy'), 2000);
  };

  return (
    <Button variant="ghost" size="sm" onClick={copy} className="no-print">
      {label === 'Copied' ? <Check className="size-4" /> : <Copy className="size-4" />}
      <span aria-live="polite">{label}</span>
    </Button>
  );
}

/** Markdown without images and links, so text from a dataset cannot load or open outside pages. */
function AnswerText({ text }: { text: string }) {
  return (
    <div className="space-y-3 break-words">
      <Markdown
        remarkPlugins={[remarkGfm]}
        disallowedElements={['img', 'a']}
        unwrapDisallowed
        components={{
          h1: ({ children }) => <h3 className="text-lg font-semibold">{children}</h3>,
          h2: ({ children }) => <h3 className="text-lg font-semibold">{children}</h3>,
          h3: ({ children }) => <h3 className="font-semibold">{children}</h3>,
          strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
          ul: ({ children }) => <ul className="list-disc pl-5 space-y-1">{children}</ul>,
          ol: ({ children }) => <ol className="list-decimal pl-5 space-y-1">{children}</ol>,
          pre: ({ children }) => <pre className="p-3.5 rounded-md bg-sunken text-sm overflow-x-auto">{children}</pre>,
          code: ({ children }) => <code className="font-mono text-sm">{children}</code>,
          table: ({ children }) => (
            <div className="overflow-x-auto"><table className="min-w-1/2 text-sm tabular-nums">{children}</table></div>
          ),
          th: ({ children }) => <th className="border-b border-field py-1.5 pr-8 text-left font-medium text-muted">{children}</th>,
          td: ({ children }) => <td className="border-b border-line py-1.5 pr-8">{children}</td>,
        }}
      >
        {text}
      </Markdown>
    </div>
  );
}
