/** Decorative: the text next to it says what is happening. */
export default function Spinner({ className = 'size-4' }: { className?: string }) {
  return (
    <span aria-hidden="true" className={`${className} shrink-0 inline-block rounded-full border-2 border-current border-t-transparent animate-spin`} />
  );
}
