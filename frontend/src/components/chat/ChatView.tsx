import type { ReactNode, RefObject } from 'react';
import { ArrowDown } from 'lucide-react';
import type { AnalysisSession, Dataset } from '../../types';
import Alert from '../ui/Alert';
import Button from '../ui/Button';
import AgentMessage from './AgentMessage';
import { useChatScroll } from './useChatScroll';

interface Props {
  chat: AnalysisSession;
  dataset?: Dataset;
  isRunning: boolean;
  reportRef: RefObject<HTMLDivElement | null>;
  onCheckAgain: () => void;
  /** Shown while the chat has no messages */
  children: ReactNode;
}

export default function ChatView({ chat, dataset, isRunning, reportRef, onCheckAgain, children }: Props) {
  const { scroller, content, onScroll, isAway, toBottom } = useChatScroll(chat.id, isRunning);
  const last = chat.messages.at(-1);

  return (
    <div className="relative flex-1 min-h-0">
      <div ref={scroller} onScroll={onScroll} tabIndex={0} role="region" aria-label="Messages" className="relative h-full overflow-y-auto focus-visible:-outline-offset-2">
        <div ref={content} className="min-h-full max-w-3xl mx-auto px-4 sm:px-6 flex flex-col">
          {chat.messages.length === 0 ? children : (
            <div ref={reportRef} className="py-6 sm:py-8">
              <div className="hidden print:block mb-8">
                <h1 className="text-xl font-semibold">{chat.title}</h1>
                {dataset && <p className="text-muted">Dataset: {dataset.name}</p>}
              </div>
              {chat.messages.map((message) => message.role === 'user' ? (
                <h2 key={message.id} data-question className="not-first:mt-12 mb-5 px-4 py-3 rounded-lg bg-sunken font-medium whitespace-pre-wrap break-words">
                  <span className="sr-only">You asked: </span>{message.content}
                </h2>
              ) : (
                <AgentMessage key={message.id} chatId={chat.id} message={message} onCheckAgain={onCheckAgain} />
              ))}
              {last?.role === 'user' && !isRunning && (
                <Alert action={<Button variant="secondary" size="sm" onClick={onCheckAgain}>Check for the answer</Button>}>
                  There is no answer yet. If the agent is still working, it will appear here.
                </Alert>
              )}
            </div>
          )}
        </div>
      </div>
      {isAway && (
        <Button variant="secondary" size="sm" onClick={toBottom} className="no-print absolute bottom-3 left-1/2 -translate-x-1/2 shadow-popover">
          <ArrowDown className="size-4" />Latest message
        </Button>
      )}
      <p role="status" className="sr-only">{isRunning ? 'The agent is working.' : last?.role === 'ai' ? 'The answer is ready.' : ''}</p>
    </div>
  );
}
