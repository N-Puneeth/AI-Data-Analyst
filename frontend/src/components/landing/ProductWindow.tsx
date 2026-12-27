import type { ReactNode } from 'react';
import { CircleCheck, FileSpreadsheet, Pause, Play, RotateCcw, TriangleAlert } from 'lucide-react';
import { exampleCode, exampleRun, exampleSheet } from '../../lib/example';
import { usePlayback } from '../../lib/usePlayback';
import Spinner from '../ui/Spinner';
import { buttonStyle } from '../ui/styles';
import RegionChart from './RegionChart';

/** When each part of the example starts, in milliseconds. */
const at = { type: 200, plan: 1350, code: 1700, run: 2800, error: 3300, fix: 5400, rerun: 6700, review: 7200, answer: 7700, end: 8800 };
const LINE_TIME = 120;

const firstLines = [...exampleCode.start, exampleCode.broken, ...exampleCode.end];
const finalLines = [...exampleCode.start, ...exampleCode.fixed, ...exampleCode.end];
const brokenIndex = exampleCode.start.length;

/** One question from start to answer: typed, coded, failed, fixed and shown as a chart. */
export default function ProductWindow() {
  const { ref, time, isStill, isDone, isPlaying, toggle, replay } = usePlayback<HTMLElement>(at.end);

  const isFixed = time >= at.fix;
  const hasError = time >= at.error && !isFixed;
  const hasAnswer = time >= at.answer;
  const typed = Math.max(0, Math.floor((time - at.type) / 25));
  const written = Math.max(0, Math.ceil((time - at.code) / LINE_TIME));

  return (
    <figure ref={ref} aria-label="Example: one question from start to answer">
      <div className="page-theme bg-surface text-ink border border-line rounded-xl shadow-window overflow-hidden">
        <div className="h-12 pl-4 pr-2 flex items-center gap-2 border-b border-line text-sm">
          <FileSpreadsheet aria-hidden="true" className="size-4 shrink-0 text-muted" />
          <span className="font-medium truncate">sample-sales.csv</span>
          <span className="px-2 py-0.5 rounded-sm bg-sunken text-xs text-muted">Example</span>
          {!isStill && (
            <span className="ml-auto flex">
              <button type="button" onClick={toggle} disabled={isDone} className={buttonStyle('ghost', 'sm', 'max-sm:w-9 max-sm:px-0')}>
                {isPlaying || isDone ? <Pause aria-hidden="true" className="size-4" /> : <Play aria-hidden="true" className="size-4" />}
                <span className="max-sm:sr-only">{isPlaying || isDone ? 'Pause' : 'Play'}</span>
              </button>
              <button type="button" onClick={replay} className={buttonStyle('ghost', 'sm', 'max-sm:w-9 max-sm:px-0')}>
                <RotateCcw aria-hidden="true" className="size-4" /><span className="max-sm:sr-only">Replay</span>
              </button>
            </span>
          )}
        </div>

        {/* A moving picture. Screen readers get the text below instead. */}
        <div aria-hidden="true">
          <p className="px-4 sm:px-6 py-4 sm:py-5 text-lg sm:text-xl font-medium border-b border-line">
            <Stack>
              <span className="invisible">{exampleRun.question}</span>
              <span>
                {typed === 0 && <span className="text-muted font-normal">Ask about your data</span>}
                {exampleRun.question.slice(0, typed)}
                {typed < exampleRun.question.length && <span className="inline-block w-0.5 h-[1.1em] -mb-[0.2em] ml-px bg-link" />}
              </span>
            </Stack>
          </p>

          <div className="grid lg:grid-cols-[1.35fr_1fr]">
            <div className="min-w-0 flex flex-col">
              <div className="flex-1 py-4 font-mono text-xs sm:text-sm">
                <Stack>
                  <CodeLines lines={finalLines} className="invisible" />
                  <CodeLines
                    lines={isFixed ? finalLines : firstLines}
                    visible={isFixed ? finalLines.length : written}
                    marked={hasError || isFixed ? brokenIndex : undefined}
                  />
                </Stack>
              </div>
              <Output time={time} />
            </div>

            <div className="min-w-0 border-t lg:border-t-0 lg:border-l border-line">
              <Stack className="h-full">
                <Sheet hasError={hasError} isClean={isFixed} isHidden={hasAnswer} />
                <div className={`px-4 sm:px-6 pt-5 sm:pt-6 pb-4 flex flex-col transition-opacity duration-300 ${hasAnswer ? '' : 'opacity-0'}`}>
                  <p className="text-lg"><strong className="font-semibold">North</strong> had the most revenue in March: <strong className="font-semibold">$12,024.55</strong>.</p>
                  <RegionChart isGrown={hasAnswer} />
                </div>
              </Stack>
            </div>
          </div>

          <StatusBar time={time} />
        </div>

        <p className="sr-only">
          The question is: {exampleRun.question} The agent writes Python code. The first run stops with an error: {exampleRun.steps[2].detail}.
          The agent removes the dollar signs and commas from the prices and runs the code again. The result is reviewed and approved.
          The answer: North had the most revenue in March, $12,024.55.
        </p>
      </div>
    </figure>
  );
}

/** Puts its children on top of each other, so the space for the largest one is there from the start. */
function Stack({ className = '', children }: { className?: string; children: ReactNode }) {
  return <span className={`grid *:col-start-1 *:row-start-1 *:min-w-0 ${className}`}>{children}</span>;
}

interface CodeProps { lines: string[]; visible?: number; marked?: number; className?: string }

function CodeLines({ lines, visible = lines.length, marked, className = '' }: CodeProps) {
  return (
    <span className={`block ${className}`}>
      {lines.map((line, index) => (
        <span key={index} className={`flex px-4 sm:px-6 border-l-3 leading-6 ${index === marked ? 'bg-warning-soft border-amber' : 'border-transparent'}`}>
          <span className="w-5 sm:w-7 shrink-0 text-muted">{index + 1}</span>
          <span className={`min-w-0 whitespace-pre-wrap wrap-anywhere ${index < visible ? '' : 'invisible'}`}>
            {line.split(/(r?"[^"]*")/).map((part, i) => <span key={i} className={i % 2 ? 'text-link' : ''}>{part}</span>)}
          </span>
        </span>
      ))}
    </span>
  );
}

function Output({ time }: { time: number }) {
  const isRunning = (time >= at.run && time < at.error) || (time >= at.rerun && time < at.review);
  const hasError = time >= at.error && time < at.rerun;
  return (
    <div className={`px-4 sm:px-6 py-4 border-t font-mono text-xs sm:text-sm transition-colors ${hasError ? 'border-amber bg-warning-soft' : 'border-line bg-canvas'}`}>
      <Stack>
        <span className="invisible whitespace-pre">{exampleCode.output}</span>
        {time < at.run && <span className="text-muted">Output</span>}
        {isRunning && <span className="text-muted">Running</span>}
        {hasError && (
          <span className="flex items-start gap-2.5 font-sans text-base font-medium text-warning"><TriangleAlert className="size-5 mt-0.5 shrink-0" /><span className="min-w-0 wrap-anywhere">{exampleRun.steps[2].detail}</span></span>
        )}
        {time >= at.review && <span className="whitespace-pre">{exampleCode.output}</span>}
      </Stack>
    </div>
  );
}

function Sheet({ hasError, isClean, isHidden }: { hasError: boolean; isClean: boolean; isHidden: boolean }) {
  const cell = 'h-9 px-2 sm:px-3 border-b border-line';
  return (
    <table className={`w-full text-xs sm:text-sm tabular-nums whitespace-nowrap transition-opacity duration-300 ${isHidden ? 'opacity-0' : ''}`}>
      <thead>
        <tr className="text-left text-muted bg-canvas">
          <th className={`${cell} w-9`} />
          {['order_date', 'region', 'quantity', 'unit_price'].map((name, i) => <th key={name} className={`${cell} font-medium ${i > 1 ? 'text-right' : ''} ${i === 2 ? 'max-sm:hidden' : ''}`}>{name}</th>)}
        </tr>
      </thead>
      <tbody>
        {exampleSheet.rows.map(([date, region, quantity, price], index) => {
          const row = exampleSheet.firstRow + index;
          return (
            <tr key={row} className={index > 6 ? 'max-sm:hidden' : ''}>
              <td className={`${cell} text-muted bg-canvas border-r`}>{row}</td>
              <td className={cell}>{date}</td>
              <td className={cell}>{region}</td>
              <td className={`${cell} text-right max-sm:hidden`}>{quantity}</td>
              <td className={`${cell} text-right`}>
                <span className={`px-1.5 -mr-1.5 py-0.5 rounded-sm ${hasError && row === exampleSheet.errorRow ? 'bg-warning-soft text-warning outline-2 outline-amber' : ''}`}>
                  {isClean ? price.replace(/[$,]/g, '') : price}
                </span>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/** The step the agent is working on, with the same words as in a real chat. */
function StatusBar({ time }: { time: number }) {
  const starts = [at.plan, at.code, at.run, at.fix, at.rerun, at.review];
  const current = starts.findLastIndex((start) => time >= start);
  const step = exampleRun.steps[current];
  const isProblem = step?.status === 'problem' && time >= at.error;
  const isDone = time >= at.answer;

  return (
    <div className="min-h-14 px-4 sm:px-6 py-3.5 flex max-sm:flex-wrap items-center gap-x-3 gap-y-2.5 border-t border-line text-sm">
      {isDone ? <CircleCheck className="size-4.5 shrink-0 text-success" />
        : isProblem ? <TriangleAlert className="size-4.5 shrink-0 text-warning" />
          : step ? <Spinner className="size-4.5 text-link" /> : <CircleCheck className="size-4.5 shrink-0 text-muted" />}
      <span className="flex-1 min-w-0 truncate font-medium">
        {isDone ? 'Done. One error found and fixed.' : isProblem ? 'The script failed. Back to the code.' : step?.title ?? 'Ready'}
      </span>
      <span className="shrink-0 flex gap-1 max-sm:w-full">
        {exampleRun.steps.map((s, index) => (
          <span key={s.id} className={`max-sm:flex-1 sm:w-9 h-1.5 rounded-full transition-colors ${index > current ? 'bg-sunken' : s.status === 'problem' && time >= at.error ? 'bg-amber' : 'bg-accent'}`} />
        ))}
      </span>
    </div>
  );
}
