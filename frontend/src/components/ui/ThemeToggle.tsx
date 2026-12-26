import { Moon, Sun } from 'lucide-react';
import { setTheme, useTheme } from '../../lib/theme';
import { buttonStyle } from './styles';

export default function ThemeToggle() {
  const { dark } = useTheme();
  const label = dark ? 'Use light theme' : 'Use dark theme';
  return (
    <button type="button" onClick={() => setTheme(dark ? 'light' : 'dark')} aria-label={label} title={label} className={buttonStyle('ghost', 'icon', 'shrink-0')}>
      {dark ? <Sun className="size-4.5" /> : <Moon className="size-4.5" />}
    </button>
  );
}
