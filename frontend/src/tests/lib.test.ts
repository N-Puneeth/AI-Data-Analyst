import { expect, test } from 'vitest';
import { groupByDate } from '../lib/dates';
import { fileError } from '../lib/files';
import { suggestQuestions } from '../lib/suggestions';
import type { DatasetColumn } from '../types';

const column = (name: string, type: DatasetColumn['type'], unique_values: number | null = null, missing = 0): DatasetColumn =>
  ({ name, type, unique_values, missing });

test('suggestions use the real columns, but not ids or free text', () => {
  const questions = suggestQuestions([
    column('order_id', 'number'), column('order_date', 'date'), column('region', 'text', 4),
    column('comment', 'text', 900), column('rating', 'number', null, 3), column('quantity', 'number'),
  ]);
  expect(questions).toHaveLength(4);
  expect(questions[0]).toBe('What is the total quantity for each region? Show a chart.');
  expect(questions[1]).toBe('How did the total quantity change by month, based on order_date?');
  expect(questions.join()).not.toMatch(/order_id|comment/);
});

test('there are always four different suggestions', () => {
  for (const columns of [[], [column('a', 'number')], [column('a', 'text', 3)]]) {
    expect(new Set(suggestQuestions(columns)).size).toBe(4);
  }
});

test('chats are grouped by date', () => {
  const now = new Date(2026, 5, 15, 12);
  const daysAgo = (days: number) => ({ created_at: new Date(2026, 5, 15 - days, 12).toISOString() });
  expect(groupByDate([0, 1, 3, 20, 200].map(daysAgo), now).map((g) => g.label))
    .toEqual(['Today', 'Yesterday', 'Previous 7 days', 'Previous 30 days', 'Older']);
});

test('files are checked before the upload', () => {
  expect(fileError(new File(['a'], 'data.CSV'))).toBeUndefined();
  expect(fileError(new File(['a'], 'data.xls'))).toMatch(/not supported/);
  expect(fileError(new File([], 'data.csv'))).toMatch(/empty/);
});
