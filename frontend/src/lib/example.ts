import type { AgentStep } from '../types';

/**
 * A worked example for the landing and sign-in pages. The error and all numbers are the real
 * output of Pandas for public/sample-sales.csv, so visitors can check them with "Try sample data".
 */
const step = (id: number, name: string, title: string, detail = '', status: AgentStep['status'] = 'done'): AgentStep =>
  ({ id, name, title, detail, status });

export const exampleRun = {
  question: 'Which region had the most revenue in March?',
  steps: [
    step(1, 'plan', 'Understanding the question', 'Revenue is quantity times unit_price, for orders in March 2025'),
    step(2, 'write_code', 'Writing Python code'),
    step(3, 'run_code', 'Running the code in a sandbox', 'ValueError: Unable to parse string "$1,197.68"', 'problem'),
    step(4, 'write_code', 'Fixing the code (attempt 2 of 4)', 'Remove "$" and "," before converting prices to numbers'),
    step(5, 'run_code', 'Running the code in a sandbox'),
    step(6, 'review', 'Reviewing columns, filters and calculation', 'Approved'),
  ],
  rows: [['North', '$12,024.55'], ['East', '$11,606.35'], ['West', '$6,638.50'], ['South', '$1,361.00']],
};
