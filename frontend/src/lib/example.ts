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

/** The script of the example. The first version stops at line 6, exactly as shown. */
export const exampleCode = {
  start: ['import pandas as pd', '', 'df = pd.read_csv("sample-sales.csv")', 'dates = pd.to_datetime(df["order_date"])', 'march = df[dates.dt.month == 3]'],
  broken: 'price = pd.to_numeric(march["unit_price"])',
  fixed: ['text = march["unit_price"].str.replace(r"[$,]", "", regex=True)', 'price = pd.to_numeric(text)'],
  end: ['revenue = march["quantity"] * price', 'print(revenue.groupby(march["region"]).sum())'],
  output: 'region\nEast     11606.35\nNorth    12024.55\nSouth     1361.00\nWest      6638.50\ndtype: float64',
};

/** Rows 47 to 55 of sample-sales.csv, around the first price that the first version cannot read. */
export const exampleSheet = {
  firstRow: 47,
  errorRow: 49,
  rows: [
    ['2025-02-26', 'North', '5', '$188.26'], ['2025-02-28', 'East', '2', '$1,207.57'], ['2025-03-02', 'West', '3', '$1,197.68'],
    ['2025-03-03', 'West', '5', '$343.64'], ['2025-03-04', 'North', '1', '$1,220.62'], ['2025-03-04', 'North', '6', '$1,142.14'],
    ['2025-03-06', 'North', '6', '$194.57'], ['2025-03-07', 'North', '2', '$63.83'], ['2025-03-09', 'East', '6', '$352.11'],
  ],
};

/** A second, smaller example. The totals are the sums of exactly these rows (see landing.test.tsx). */
export const messyExample = {
  question: 'Which product brought in the most money?',
  rows: [
    ['2025-03-03', 'Desk', '$1,240.00', '2'], ['3 Mar 2025', 'chair', '185', '4'], ['03/04/2025', 'Chair', '$185.00', ''],
    ['2025-03-05', 'DESK', '1240', '1'], ['Mar 6, 2025', 'Lamp', 'USD 48', '10'], ['2025-03-06', ' chair', '$185', '3'],
    ['7 Mar 2025', 'lamp', '48.00', '5'], ['03/08/2025', 'Chair', '185.00', '2'],
  ],
  totals: [['Desk', 3720], ['Chair', 1665], ['Lamp', 720]] as [string, number][],
};
