import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';

interface Item {
  label: string;
  icon: ReactNode;
  onSelect: () => void;
  danger?: boolean;
}

interface Props {
  label: string;
  trigger: ReactNode;
  triggerClass: string;
  items: Item[];
}

/** A small action menu. Arrow keys move, Enter selects, Escape closes. */
export default function Menu({ label, trigger, triggerClass, items }: Props) {
  const [position, setPosition] = useState<{ top: number; right: number } | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const isOpen = position !== null;

  useEffect(() => {
    if (!isOpen) return;
    list.current?.querySelector('button')?.focus();
    const close = (event: Event) => {
      if (event.type === 'pointerdown' && list.current?.parentElement?.contains(event.target as Node)) return;
      setPosition(null);
    };
    document.addEventListener('pointerdown', close);
    window.addEventListener('resize', close);
    window.addEventListener('scroll', close, true);
    return () => {
      document.removeEventListener('pointerdown', close);
      window.removeEventListener('resize', close);
      window.removeEventListener('scroll', close, true);
    };
  }, [isOpen]);

  const toggle = () => {
    if (isOpen) return setPosition(null);
    // Fixed position, so a scrolling sidebar cannot cut the menu off
    const box = button.current!.getBoundingClientRect();
    const height = items.length * 40 + 10;
    const top = box.bottom + height + 8 > window.innerHeight ? box.top - height - 4 : box.bottom + 4;
    setPosition({ top, right: Math.max(8, document.documentElement.clientWidth - box.right) });
  };

  const handleKeys = (event: KeyboardEvent) => {
    const buttons = [...list.current!.querySelectorAll('button')];
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (event.key === 'ArrowDown') buttons[(index + 1) % buttons.length].focus();
    else if (event.key === 'ArrowUp') buttons[(index - 1 + buttons.length) % buttons.length].focus();
    else if (event.key === 'Escape') { setPosition(null); button.current?.focus(); }
    else if (event.key === 'Tab') return setPosition(null);
    else return;
    event.preventDefault();
    event.stopPropagation(); // Escape must not also close a dialog around the menu
  };

  return (
    <div className="shrink-0">
      <button ref={button} type="button" aria-label={label} title={label} aria-haspopup="menu" aria-expanded={isOpen} onClick={toggle} className={triggerClass}>
        {trigger}
      </button>
      {position && (
        <div ref={list} role="menu" aria-label={label} onKeyDown={handleKeys} style={position} className="fixed z-20 min-w-44 p-1 bg-surface border border-line rounded-md shadow-popover">
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              onClick={() => { setPosition(null); button.current?.focus(); item.onSelect(); }}
              className={`w-full h-10 flex items-center gap-2.5 px-3 rounded-sm text-sm text-left hover:bg-sunken focus-visible:-outline-offset-2 [&_svg]:size-4 ${item.danger ? 'text-danger' : ''}`}
            >
              {item.icon}{item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
