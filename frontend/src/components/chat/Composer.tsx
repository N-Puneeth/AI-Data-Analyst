import { useLayoutEffect, useRef, type FormEvent, type KeyboardEvent } from 'react';
import { ArrowUp, Square } from 'lucide-react';
import Button from '../ui/Button';

interface Props {
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  onStop: () => void;
  isRunning: boolean;
  isStopping: boolean;
  /** Why sending is not possible right now */
  blockedReason?: string;
}

export default function Composer({ value, onChange, onSend, onStop, isRunning, isStopping, blockedReason }: Props) {
  const textarea = useRef<HTMLTextAreaElement>(null);
  const canSend = value.trim() !== '' && !isRunning && !blockedReason;

  // Grow with the text, up to the maximum height in the class name
  useLayoutEffect(() => {
    const element = textarea.current!;
    element.style.height = 'auto';
    element.style.height = `${element.scrollHeight}px`;
  }, [value]);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (canSend) onSend();
  };

  const handleKeys = (event: KeyboardEvent) => {
    // isComposing: Enter also confirms a word in some input methods
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) handleSubmit(event);
  };

  return (
    <form onSubmit={handleSubmit}>
      <div className="flex items-end gap-2 p-1.5 bg-surface border border-field rounded-lg focus-within:outline-2 focus-within:outline-link focus-within:-outline-offset-1">
        <textarea
          ref={textarea}
          rows={1}
          maxLength={2000}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeys}
          aria-label="Your question"
          aria-describedby="composer-hint"
          placeholder="Ask about your data"
          className="flex-1 min-w-0 max-h-44 px-2.5 py-2 bg-transparent outline-none resize-none placeholder:text-muted"
        />
        {isRunning ? (
          <Button variant="secondary" onClick={onStop} loading={isStopping}>
            {!isStopping && <Square className="size-3.5" fill="currentColor" />}{isStopping ? 'Stopping' : 'Stop'}
          </Button>
        ) : (
          <Button type="submit" size="iconLarge" disabled={!canSend} aria-label="Send question">
            <ArrowUp className="size-5" />
          </Button>
        )}
      </div>
      <p id="composer-hint" className="mt-1.5 px-1 text-xs text-muted">
        {blockedReason ?? <>Enter to send, Shift + Enter for a new line. <span className="hidden sm:inline">The agent can make mistakes, so check important results.</span></>}
      </p>
    </form>
  );
}
