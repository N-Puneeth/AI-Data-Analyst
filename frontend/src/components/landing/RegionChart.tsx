import { exampleRun } from '../../lib/example';

const bars = exampleRun.rows.map(([region, revenue]) => ({ region, value: Number(revenue.replace(/[$,]/g, '')) }));
const max = Math.max(...bars.map((bar) => bar.value));

/** Revenue of the four regions in March. The bars grow when isGrown changes to true. */
export default function RegionChart({ isGrown }: { isGrown: boolean }) {
  return (
    <div className="flex-1 min-h-44 mt-5 mb-7 flex items-stretch gap-2 sm:gap-4 border-b border-field text-sm">
      {bars.map(({ region, value }, index) => (
        <div key={region} className="relative flex-1 min-w-0 mb-[-1.75rem] pb-7 flex flex-col justify-end text-center">
          <div className="flex-1 flex flex-col justify-end">
            <div
              title={`${region}: ${value.toLocaleString('en-US', { style: 'currency', currency: 'USD' })}`}
              className="relative transition-[height] duration-700 ease-out"
              style={{ height: isGrown ? `${(value / max) * 86}%` : '0%', transitionDelay: `${index * 80}ms` }}
            >
              <span className={`absolute inset-x-0 bottom-full mb-1 tabular-nums ${index === 0 ? 'font-semibold' : 'text-muted'}`}>${Math.round(value).toLocaleString('en-US')}</span>
              <span className={`block mx-auto w-full max-w-16 h-full rounded-t-sm ${index === 0 ? 'bg-accent' : 'bg-field/45'}`} />
            </div>
          </div>
          <span className="absolute bottom-0 inset-x-0 h-6 leading-6">{region}</span>
        </div>
      ))}
    </div>
  );
}
