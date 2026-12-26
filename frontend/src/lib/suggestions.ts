import type { DatasetColumn } from '../types';

const isId = (name: string) => /(^|[\s_-])(id|no|nr|number|code|zip|phone)$/i.test(name) || /^id/i.test(name);
const isSummable = (name: string) => /quantity|qty|units|sales|amount|revenue|cost|total|profit/i.test(name);

/** Four questions that fit the real columns of a dataset. */
export function suggestQuestions(columns: DatasetColumn[]): string[] {
  const usable = columns.filter((c) => c.name.length <= 40 && !/[\r\n]/.test(c.name) && !c.name.startsWith('Unnamed'));
  const measures = usable.filter((c) => c.type === 'number' && !isId(c.name));
  const categories = usable.filter((c) => c.type === 'text' && (c.unique_values ?? 0) >= 2 && (c.unique_values ?? 0) <= 30);
  const date = usable.find((c) => c.type === 'date');
  const [first, second] = [...measures].sort((a, b) => Number(isSummable(b.name)) - Number(isSummable(a.name)));
  const value = (column: DatasetColumn) => `${isSummable(column.name) ? 'total' : 'average'} ${column.name}`;

  const questions: string[] = [];
  if (first && categories[0]) questions.push(`What is the ${value(first)} for each ${categories[0].name}? Show a chart.`);
  if (first && date) questions.push(`How did the ${value(first)} change by month, based on ${date.name}?`);
  if (second && categories.length) questions.push(`Which ${(categories[1] ?? categories[0]).name} has the highest ${value(second)}?`);
  if (columns.some((c) => c.missing > 0)) questions.push('Which columns have missing values, and how many?');
  if (first && second) questions.push(`Is there a relationship between ${first.name} and ${second.name}?`);
  if (categories[0]) questions.push(`Which ${categories[0].name} appears most often?`);
  if (first) questions.push(`What are the highest and lowest values of ${first.name}?`);
  questions.push('Give me a short overview of this dataset.', 'Are there duplicate rows?', 'What does each column contain?', 'How many rows have at least one missing value?');
  return questions.slice(0, 4);
}
