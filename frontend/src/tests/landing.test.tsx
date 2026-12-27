import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, test, vi } from 'vitest';
import AuthProvider from '../contexts/AuthProvider';
import { exampleCode, exampleRun, exampleSheet, messyExample } from '../lib/example';
import LandingPage from '../pages/LandingPage';
import sampleFile from '../../public/sample-sales.csv?raw';

const open = () => render(<AuthProvider><MemoryRouter><LandingPage /></MemoryRouter></AuthProvider>);
const example = () => screen.getByRole('figure', { name: /Example/ });
const defaultMatchMedia = window.matchMedia;

afterEach(() => {
  vi.useRealTimers();
  window.matchMedia = defaultMatchMedia;
});

test('the first page leads to sign up and to the code', () => {
  open();
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Ask your spreadsheet anything.');
  for (const link of screen.getAllByRole('link', { name: 'Try it free' })) expect(link).toHaveAttribute('href', '/signup');
  expect(screen.getByRole('link', { name: 'View code on GitHub' })).toHaveAttribute('href', expect.stringContaining('github.com'));
});

test('the example can be played, paused and replayed', () => {
  vi.useFakeTimers();
  open();
  const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

  fireEvent.click(screen.getByRole('button', { name: 'Replay' }));
  wait(4000);
  expect(example()).toHaveTextContent('The script failed');
  fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
  wait(20_000);
  expect(example()).toHaveTextContent('The script failed');
  fireEvent.click(screen.getByRole('button', { name: 'Play' }));
  wait(20_000);
  expect(example()).toHaveTextContent('Done. One error found and fixed.');
  expect(screen.getByRole('button', { name: 'Pause' })).toBeDisabled();
});

test('with reduced motion the finished example is shown without controls', () => {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: query.includes('reduced-motion'), media: query, addEventListener: vi.fn(), removeEventListener: vi.fn(),
  }));
  open();
  expect(example()).toHaveTextContent('Done. One error found and fixed.');
  expect(screen.queryByRole('button', { name: /Pause|Play|Replay/ })).not.toBeInTheDocument();
});

test('the numbers of the examples are correct', () => {
  const rows = sampleFile.trim().split(/\r?\n/).map((line) => line.match(/("[^"]*"|[^,]*)(,|$)/g)!.map((cell) => cell.replace(/,$/, '').replaceAll('"', '')));
  const toNumber = (text: string) => Number(text.replace(/[^\d.]/g, ''));

  // The rows of the product window are the real rows of the file
  exampleSheet.rows.forEach(([date, region, quantity, price], index) => {
    const row = rows[exampleSheet.firstRow - 1 + index];
    expect([row[1], row[2], row[5], row[6]]).toEqual([date, region, quantity, price]);
  });
  for (const [region, revenue] of exampleRun.rows) {
    const total = rows.filter((row) => row[1].startsWith('2025-03') && row[2] === region).reduce((sum, row) => sum + Number(row[5]) * toNumber(row[6]), 0);
    expect(total).toBeCloseTo(toNumber(revenue), 2);
    expect(exampleCode.output).toContain(toNumber(revenue).toFixed(2));
  }
  for (const [product, total] of messyExample.totals) {
    const matches = messyExample.rows.filter((row) => row[1].trim().toLowerCase() === product.toLowerCase());
    expect(matches.reduce((sum, row) => sum + toNumber(row[2]) * Number(row[3]), 0)).toBe(total);
  }
});
