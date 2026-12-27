import { useState, type ReactNode } from 'react';
import { Check, ChevronRight, Copy } from 'lucide-react';
import Button from '../ui/Button';

interface Props {
  summary: string;
  note?: ReactNode;
  open?: boolean;
  children: ReactNode;
}

/** A row that opens and closes, for the details below an answer. */
export function Details({ summary, note, open, children }: Props) {
  return (
    <details open={open} className="group">
      <summary className="flex items-center gap-2 min-h-11 px-3.5 py-2 text-sm rounded-md list-none [&::-webkit-details-marker]:hidden">
        <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted transition-transform group-open:rotate-90" />
        <span className="font-medium whitespace-nowrap">{summary}</span>
        {note && <span className="ml-auto text-right text-muted tabular-nums">{note}</span>}
      </summary>
      <div className="px-3.5 pt-1 pb-4">{children}</div>
    </details>
  );
}

export function Code({ code, output, open }: { code: string; output?: string; open?: boolean }) {
  const lineCount = code.split('\n').length;
  return (
    <Details summary="Python code and output" note={lineCount === 1 ? '1 line' : `${lineCount} lines`} open={open}>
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
