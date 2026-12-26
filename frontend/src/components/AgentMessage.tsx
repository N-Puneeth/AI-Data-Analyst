import { useEffect, useState } from 'react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { AlertTriangle, BarChart2, CheckCircle2, ChevronRight, Download, Terminal, Wrench } from 'lucide-react';
import { sessionsApi } from '../services/api';
import type { AgentRun, AgentStep, ConversationMessage } from '../types';

/** One reply of the agent: its steps, the answer, the charts, and the code behind it. */
export default function AgentMessage({ sessionId, message }: { sessionId: string; message: ConversationMessage }) {
  const { run, content, generated_code: code } = message;
  const isRunning = message.execution_status === 'running';
  const failedAttempts = run?.attempts.filter((attempt) => attempt.problem).length ?? 0;

  return (
    <div className="mt-1">
      {isRunning && !run && <StepRow step={{ id: 0, name: '', title: 'Starting', detail: '', status: 'running' }} />}
      {run && <StepList run={run} isRunning={isRunning} />}

      {message.execution_status === 'success' && failedAttempts > 0 && (
        <div className="mb-6 flex items-start gap-3 bg-amber-500/10 border border-amber-500/30 text-amber-300 rounded-xl p-4 text-sm">
          <Wrench className="w-5 h-5 shrink-0" />
          <span>
            The agent found {failedAttempts === 1 ? 'a problem' : `${failedAttempts} problems`} in its own work
            and fixed {failedAttempts === 1 ? 'it' : 'them'}. Attempt {failedAttempts + 1} was accepted.
          </span>
        </div>
      )}

      {message.role === 'ai' && content && (
        <div className="mb-6 text-[15px] text-slate-200 p-4 md:p-6 bg-slate-800/20 border border-slate-700/50 rounded-xl shadow-sm">
          <h3 className="text-xs font-bold text-cyan-500/80 mb-4 uppercase tracking-widest">Answer</h3>
          {/* Messages from before the agent existed are plain program output */}
          {run ? <AnswerText text={content} /> : <pre className="font-mono text-sm whitespace-pre-wrap leading-relaxed">{content}</pre>}
        </div>
      )}

      {!!message.chart_count && <Charts sessionId={sessionId} messageId={message.id} />}

      {!isRunning && code && <CodeDetails code={code} output={run?.output} />}
    </div>
  );
}

function StepList({ run, isRunning }: { run: AgentRun; isRunning: boolean }) {
  const tokens = run.input_tokens + run.output_tokens;
  return (
    <div className="mb-6 space-y-2.5 font-mono text-xs" aria-live="polite">
      {run.steps.map((step) => <StepRow key={step.id} step={step} />)}
      {!isRunning && (
        <div className="text-slate-500 pt-1">
          {run.attempts.length} {run.attempts.length === 1 ? 'attempt' : 'attempts'} · {run.seconds}s · {tokens.toLocaleString()} tokens
        </div>
      )}
    </div>
  );
}

function StepRow({ step }: { step: AgentStep }) {
  return (
    <div className="flex items-start gap-2.5 text-slate-400">
      {step.status === 'running' && <div className="w-4 h-4 shrink-0 border-2 border-cyan-500 border-t-transparent rounded-full animate-spin" />}
      {step.status === 'done' && <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-500" />}
      {step.status === 'problem' && <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />}
      <div className="min-w-0 break-words">
        <span className={step.status === 'problem' ? 'text-amber-300' : 'text-slate-300'}>{step.title}</span>
        {step.detail && <span className="text-slate-500 whitespace-pre-line"> - {step.detail}</span>}
      </div>
    </div>
  );
}

/** Markdown without images and links, so text from a dataset cannot load or open outside pages. */
function AnswerText({ text }: { text: string }) {
  return (
    <div className="space-y-3 leading-relaxed break-words">
      <Markdown
        remarkPlugins={[remarkGfm]}
        disallowedElements={['img', 'a']}
        unwrapDisallowed
        components={{
          h1: ({ children }) => <h4 className="text-lg font-bold text-white">{children}</h4>,
          h2: ({ children }) => <h4 className="text-lg font-bold text-white">{children}</h4>,
          h3: ({ children }) => <h4 className="font-bold text-white">{children}</h4>,
          ul: ({ children }) => <ul className="list-disc pl-5 space-y-1">{children}</ul>,
          ol: ({ children }) => <ol className="list-decimal pl-5 space-y-1">{children}</ol>,
          pre: ({ children }) => <pre className="bg-[#0B1120] rounded-lg p-3 text-sm overflow-x-auto">{children}</pre>,
          code: ({ children }) => <code className="font-mono text-cyan-300 text-sm">{children}</code>,
          table: ({ children }) => <div className="overflow-x-auto"><table className="text-sm border-collapse">{children}</table></div>,
          th: ({ children }) => <th className="border border-slate-700 px-3 py-1.5 text-left text-white">{children}</th>,
          td: ({ children }) => <td className="border border-slate-700 px-3 py-1.5">{children}</td>,
        }}
      >
        {text}
      </Markdown>
    </div>
  );
}

function CodeDetails({ code, output }: { code: string; output?: string }) {
  return (
    <details className="group mb-6 bg-[#0B1120] rounded-xl border border-slate-800 overflow-hidden shadow-xl shadow-black/20">
      <summary className="bg-slate-900/60 px-4 py-2.5 text-xs font-mono text-slate-400 flex items-center gap-2 cursor-pointer list-none">
        <ChevronRight className="w-4 h-4 transition-transform group-open:rotate-90" />
        <Terminal className="w-4 h-4 text-cyan-500" /> Code and raw output
      </summary>
      <pre className="p-4 md:p-5 text-[12px] leading-relaxed text-cyan-300 font-mono overflow-x-auto border-t border-slate-800">{code}</pre>
      {output && (
        <pre className="p-4 md:p-5 text-[12px] leading-relaxed text-slate-300 font-mono overflow-x-auto border-t border-slate-800">{output}</pre>
      )}
    </details>
  );
}

/** Loads the saved charts of a message, so they are still there after a page reload. */
function Charts({ sessionId, messageId }: { sessionId: string; messageId: string }) {
  const [images, setImages] = useState<string[]>([]);

  useEffect(() => {
    sessionsApi.charts(sessionId, messageId)
      .then(setImages)
      .catch((error) => console.error('Failed to load charts', error));
  }, [sessionId, messageId]);

  return (
    <div className="space-y-4 mb-6">
      <h3 className="text-xs font-bold text-emerald-500/80 uppercase tracking-widest flex items-center gap-2">
        <BarChart2 className="w-4 h-4" /> Visualizations
      </h3>
      {images.map((image, index) => (
        <div key={index} className="group relative bg-white p-2 rounded-xl border border-slate-700 shadow-xl inline-block w-full max-w-2xl">
          <img src={`data:image/png;base64,${image}`} alt={`Chart ${index + 1}`} className="w-full h-auto rounded-lg" />
          <a
            href={`data:image/png;base64,${image}`}
            download={`Chart_${index + 1}.png`}
            className="no-print absolute top-4 right-4 p-2 bg-slate-900/80 hover:bg-slate-900 text-white rounded-lg md:opacity-0 group-hover:opacity-100 transition-all shadow-lg backdrop-blur-sm"
            title="Download PNG"
          >
            <Download className="w-4 h-4" />
          </a>
        </div>
      ))}
    </div>
  );
}
