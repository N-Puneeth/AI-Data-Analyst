export default function Skeleton({ className = 'h-4 w-full' }: { className?: string }) {
  return <div aria-hidden="true" className={`rounded-md bg-sunken animate-pulse ${className}`} />;
}
