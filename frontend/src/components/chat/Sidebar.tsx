import { useState, type FormEvent } from 'react';
import { LogOut, MoreHorizontal, Pencil, Plus, Search, Settings, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/auth';
import { groupByDate } from '../../lib/dates';
import { toApiError } from '../../services/errors';
import type { AnalysisSession } from '../../types';
import Alert from '../ui/Alert';
import Button from '../ui/Button';
import Dialog from '../ui/Dialog';
import Input from '../ui/Input';
import Logo from '../ui/Logo';
import Menu from '../ui/Menu';
import Skeleton from '../ui/Skeleton';
import Spinner from '../ui/Spinner';
import { buttonStyle } from '../ui/styles';
import ThemeToggle from '../ui/ThemeToggle';
import { useToast } from '../ui/toast';

interface Props {
  chats: AnalysisSession[];
  isLoading: boolean;
  activeId: number | null;
  runningId: number | null;
  onOpen: (id: number | null) => void;
  onRename: (id: number, title: string) => Promise<void>;
  onDelete: (chat: AnalysisSession) => Promise<void>;
}

export default function Sidebar({ chats, isLoading, activeId, runningId, onOpen, onRename, onDelete }: Props) {
  const { user, signOut } = useAuth();
  const [search, setSearch] = useState('');
  const [renaming, setRenaming] = useState<AnalysisSession | null>(null);
  const [deleting, setDeleting] = useState<AnalysisSession | null>(null);

  const term = search.trim().toLowerCase();
  const matches = chats.filter((chat) =>
    chat.title.toLowerCase().includes(term)
    || chat.messages.some((m) => m.role === 'user' && m.content?.toLowerCase().includes(term)));

  return (
    <div className="flex flex-col flex-1 min-w-0 min-h-0">
      <div className="p-3 pb-2 space-y-3">
        <div className="h-9 px-1 flex items-center"><Logo to="/dashboard" /></div>
        <Button variant="secondary" onClick={() => onOpen(null)} className="w-full"><Plus className="size-4" />New chat</Button>
        {chats.length > 0 && (
          <div className="relative">
            <Search aria-hidden="true" className="absolute left-3 top-2.5 size-4 text-muted" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search chats"
              placeholder="Search chats"
              className="w-full h-9 pl-9 pr-2 rounded-md bg-canvas border border-field text-sm placeholder:text-muted"
            />
          </div>
        )}
      </div>

      <nav aria-label="Chats" className="flex-1 overflow-y-auto px-3 py-2">
        {isLoading && <div role="status" aria-label="Loading chats" className="space-y-2.5 pt-2"><Skeleton className="h-8" /><Skeleton className="h-8" /><Skeleton className="h-8 w-2/3" /></div>}
        {!isLoading && chats.length === 0 && <p className="px-2 pt-2 text-sm text-muted">Your chats will appear here.</p>}
        {chats.length > 0 && matches.length === 0 && <p className="px-2 pt-2 text-sm text-muted break-words">No chat contains "{search.trim()}".</p>}
        {groupByDate(matches).map((group) => (
          <section key={group.label} className="mb-4">
            <h2 className="px-2 mb-1 text-xs font-medium text-muted">{group.label}</h2>
            <ul className="space-y-0.5">
              {group.items.map((chat) => {
                const isActive = chat.id === activeId;
                return (
                  <li key={chat.id} className={`group flex items-center min-w-0 rounded-md ${isActive ? 'bg-accent-soft' : 'hover:bg-sunken'}`}>
                    <button
                      type="button"
                      onClick={() => onOpen(chat.id)}
                      aria-current={isActive ? 'page' : undefined}
                      className={`flex-1 min-w-0 h-9 px-2 flex items-center gap-2 rounded-md text-sm text-left ${isActive ? 'font-medium' : ''}`}
                    >
                      <span className="truncate" title={chat.title}>{chat.title}</span>
                      {chat.id === runningId && <><Spinner className="size-3.5 text-link" /><span className="sr-only">(working)</span></>}
                    </button>
                    <Menu
                      label={`Options for ${chat.title}`}
                      trigger={<MoreHorizontal className="size-4" />}
                      triggerClass={buttonStyle('ghost', 'icon', `md:opacity-0 group-hover:opacity-100 focus-visible:opacity-100 aria-expanded:opacity-100 ${isActive ? 'md:opacity-100' : ''}`)}
                      items={[
                        { label: 'Rename', icon: <Pencil />, onSelect: () => setRenaming(chat) },
                        { label: 'Delete', icon: <Trash2 />, onSelect: () => setDeleting(chat), danger: true },
                      ]}
                    />
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </nav>

      <div className="p-3 border-t border-line flex items-center gap-0.5">
        <span className="flex-1 min-w-0 px-1 text-sm truncate" title={user?.email}>{user?.name || user?.email}</span>
        <ThemeToggle />
        <Link to="/settings" aria-label="Settings" title="Settings" className={buttonStyle('ghost', 'icon')}><Settings className="size-4.5" /></Link>
        <button type="button" onClick={signOut} aria-label="Sign out" title="Sign out" className={buttonStyle('ghost', 'icon')}><LogOut className="size-4.5" /></button>
      </div>

      {renaming && <RenameDialog chat={renaming} onRename={onRename} onClose={() => setRenaming(null)} />}
      {deleting && <DeleteDialog chat={deleting} onDelete={onDelete} onClose={() => setDeleting(null)} />}
    </div>
  );
}

function RenameDialog({ chat, onRename, onClose }: { chat: AnalysisSession; onRename: Props['onRename']; onClose: () => void }) {
  const showToast = useToast();
  const [title, setTitle] = useState(chat.title);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (pending) return;
    if (!title.trim()) return setError('Enter a title.');
    setPending(true);
    try {
      await onRename(chat.id, title.trim());
      showToast('Chat renamed');
      onClose();
    } catch (error) {
      setError(toApiError(error).message);
      setPending(false);
    }
  };

  return (
    <Dialog title="Rename chat" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-5">
        <Input label="Title" value={title} maxLength={100} error={error} autoFocus onFocus={(e) => e.target.select()} onChange={(e) => { setTitle(e.target.value); setError(''); }} />
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={pending}>Save title</Button>
        </div>
      </form>
    </Dialog>
  );
}

function DeleteDialog({ chat, onDelete, onClose }: { chat: AnalysisSession; onDelete: Props['onDelete']; onClose: () => void }) {
  const showToast = useToast();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  const handleDelete = async () => {
    setPending(true);
    try {
      await onDelete(chat);
      showToast('Chat deleted');
      onClose();
    } catch (error) {
      setError(toApiError(error).message);
      setPending(false);
    }
  };

  return (
    <Dialog title="Delete this chat?" onClose={onClose}>
      <p className="text-muted break-words">"{chat.title}" will be deleted with its answers, charts and uploaded file. This cannot be undone.</p>
      {error && <div className="mt-4"><Alert kind="error">{error}</Alert></div>}
      <div className="mt-6 flex justify-end gap-3">
        <Button variant="secondary" onClick={onClose} autoFocus>Cancel</Button>
        <Button variant="danger" onClick={handleDelete} loading={pending}>Delete chat</Button>
      </div>
    </Dialog>
  );
}
