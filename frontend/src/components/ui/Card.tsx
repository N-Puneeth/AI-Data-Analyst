import type { ReactNode } from 'react';

export default function Card({ children, className = 'p-5 sm:p-6' }: { children: ReactNode; className?: string }) {
  return <div className={`bg-surface border border-line rounded-lg ${className}`}>{children}</div>;
}
