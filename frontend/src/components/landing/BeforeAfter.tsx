import { ArrowDown, ArrowRight } from 'lucide-react';
import { messyExample } from '../../lib/example';

const { question, rows, totals } = messyExample;
const max = totals[0][1];

/** Eight messy rows, and the answer that is calculated from exactly these rows. */
export default function BeforeAfter() {
  return (
    <div className="grid items-center gap-8 *:min-w-0 lg:grid-cols-[1.25fr_auto_1fr] lg:gap-10">
      <div>
        <div className="overflow-x-auto border border-line rounded-lg bg-surface">
          <table className="w-full text-xs sm:text-sm whitespace-nowrap">
            <caption className="sr-only">Before: eight rows with mixed date formats, prices as text and a missing quantity</caption>
            <thead>
              <tr className="bg-sunken text-left text-muted">
                <th className="w-9 max-sm:hidden"><span className="sr-only">Row</span></th>
                {['date', 'product', 'price', 'quantity'].map((name) => <th key={name} className="h-10 px-2 sm:px-4 font-medium border-l border-line">{name}</th>)}
              </tr>
            </thead>
            <tbody className="font-mono">
              {rows.map((row, index) => (
                <tr key={index} className="border-t border-line">
                  <td className="text-center text-muted bg-sunken max-sm:hidden">{index + 2}</td>
                  {row.map((value, column) => (
                    <td key={column} className={`h-10 px-2 sm:px-4 border-l border-line whitespace-pre ${value ? '' : 'bg-accent-soft'}`}>
                      {value || <span className="font-sans text-link">blank</span>}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-sm text-muted">Four date formats, prices stored as text, one product spelled three ways.</p>
      </div>

      <ArrowRight aria-hidden="true" strokeWidth={1.5} className="hidden lg:block size-10 text-link" />
      <ArrowDown aria-hidden="true" strokeWidth={1.5} className="lg:hidden size-8 text-link" />

      <div>
        <p className="text-muted">{question}</p>
        <p className="mt-3 text-xl sm:text-2xl font-medium tracking-tight text-pretty">Desks brought in the most, <strong className="font-semibold text-link">$3,720</strong>. One chair order had no quantity, so it was left out.</p>
        <dl className="mt-8 space-y-5">
          {totals.map(([product, total], index) => (
            <div key={product}>
              <div className="flex justify-between text-sm">
                <dt className="font-medium">{product}</dt>
                <dd className="tabular-nums">${total.toLocaleString('en-US')}</dd>
              </div>
              <div aria-hidden="true" className="mt-1.5 h-7 border-l border-field">
                <div className={`h-full rounded-r-sm ${index === 0 ? 'bg-accent' : 'bg-field/45'}`} style={{ width: `${(total / max) * 100}%` }} />
              </div>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
