import { exampleRun } from '../lib/example';
import Card from './ui/Card';
import Steps from './chat/Steps';

/** A clearly labelled example of one question, built from the same parts as the real chat. */
export default function ExampleRun() {
  return (
    <figure>
      <Card className="page-theme text-ink shadow-window overflow-hidden">
        <p className="px-5 py-4 bg-sunken font-medium">{exampleRun.question}</p>
        <div className="px-5 py-5 border-b border-line">
          <Steps steps={exampleRun.steps} />
        </div>
        <div className="px-5 py-5">
          <p><strong className="font-semibold">North</strong> had the most revenue in March: <strong className="font-semibold">$12,024.55</strong>.</p>
          <table className="mt-4 w-full text-sm">
            <thead>
              <tr className="border-b border-line text-left text-muted">
                <th className="py-1.5 font-medium">Region</th>
                <th className="py-1.5 font-medium text-right">Revenue</th>
              </tr>
            </thead>
            <tbody>
              {exampleRun.rows.map(([region, revenue]) => (
                <tr key={region} className="border-b border-line last:border-0">
                  <td className="py-1.5">{region}</td>
                  <td className="py-1.5 text-right tabular-nums">{revenue}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <figcaption className="mt-3 text-sm text-muted">Example, based on the sample sales file that comes with the app.</figcaption>
    </figure>
  );
}
