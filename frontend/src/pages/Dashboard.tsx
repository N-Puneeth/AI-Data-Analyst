import { useRef, useState } from 'react';
import { ChevronDown, FileText, Menu as MenuIcon, Printer } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { useReactToPrint } from 'react-to-print';
import ChatView from '../components/chat/ChatView';
import Composer from '../components/chat/Composer';
import Sidebar from '../components/chat/Sidebar';
import Suggestions from '../components/chat/Suggestions';
import UploadPanel from '../components/chat/UploadPanel';
import { useChats } from '../components/chat/useChats';
import StartingUp from '../components/StartingUp';
import Alert from '../components/ui/Alert';
import Button from '../components/ui/Button';
import Dialog from '../components/ui/Dialog';
import Menu from '../components/ui/Menu';
import Skeleton from '../components/ui/Skeleton';
import { buttonStyle } from '../components/ui/styles';
import { useToast } from '../components/ui/toast';
import { exportFileName, exportMarkdown } from '../lib/files';
import { useOnline, useTitle } from '../lib/hooks';
import { toApiError } from '../services/errors';
import type { AnalysisSession, Dataset } from '../types';

export default function Dashboard() {
  const chats = useChats();
  const isOnline = useOnline();
  const showToast = useToast();
  const [params, setParams] = useSearchParams();
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [notice, setNotice] = useState<{ chatId: number; kind: 'warning' | 'error'; text: string } | null>(null);
  const reportRef = useRef<HTMLDivElement>(null);

  // The open chat is part of the address, so it survives a reload. Without one, open the newest.
  const wanted = params.get('chat');
  const chat = wanted === 'new' ? undefined : chats.chats.find((c) => String(c.id) === wanted) ?? (wanted ? undefined : chats.chats[0]);
  const dataset = chats.datasets.find((d) => d.id === chat?.dataset_id);
  const isRunning = chat !== undefined && chats.runningId === chat.id;
  const canChat = chat !== undefined && (chat.dataset_id !== null || chat.messages.length > 0);
  useTitle(chat?.title ?? 'New chat');

  const print = useReactToPrint({ contentRef: reportRef, documentTitle: chat && exportFileName(chat) });

  const openChat = (id: number | null) => {
    setParams({ chat: id === null ? 'new' : String(id) });
    setIsDrawerOpen(false);
  };

  const ask = async (question: string) => {
    if (!chat) return;
    setNotice(null);
    setDraft('');
    try {
      await chats.ask(chat.id, question);
    } catch (error) {
      const { status, message } = toApiError(error);
      setDraft((current) => current || question); // nothing was sent, so give the text back
      const text = status === 429 ? `${message} The limit resets at ${nextUtcMidnight()}.` : message;
      setNotice({ chatId: chat.id, kind: status === 429 ? 'warning' : 'error', text });
    }
  };

  const reload = () => chats.reload().catch((error) => showToast(toApiError(error).message, 'error'));

  const sidebar = (
    <Sidebar
      chats={chats.chats}
      isLoading={chats.status === 'loading'}
      activeId={chat?.id ?? null}
      runningId={chats.runningId}
      onOpen={openChat}
      onRename={chats.rename}
      onDelete={async (deleted) => {
        await chats.remove(deleted);
        if (deleted.id === chat?.id) setParams({});
      }}
    />
  );

  return (
    <div className="relative h-dvh flex overflow-hidden">
      <aside className="no-print hidden md:flex w-64 shrink-0 bg-surface border-r border-line">{sidebar}</aside>
      {isDrawerOpen && <Dialog title="Chats" shape="drawer" onClose={() => setIsDrawerOpen(false)}>{sidebar}</Dialog>}

      <main className="flex-1 min-w-0 flex flex-col">
        <ChatHeader chat={chat} dataset={dataset} onOpenDrawer={() => setIsDrawerOpen(true)} onPrint={print} />

        {chats.status === 'loading' && (
          <div className="w-full max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-5">
            <Skeleton className="h-12" /><Skeleton className="h-4 w-3/4" /><Skeleton className="h-4 w-1/2" /><Skeleton className="h-56" />
            <StartingUp pending />
          </div>
        )}

        {chats.status === 'error' && (
          <div className="w-full max-w-3xl mx-auto px-4 sm:px-6 py-8">
            <Alert kind="error" action={<Button variant="secondary" size="sm" onClick={chats.retry}>Try again</Button>}>
              Your chats could not be loaded. They are still saved on the server.
            </Alert>
          </div>
        )}

        {chats.status === 'ready' && !canChat && (
          <UploadPanel key={wanted} onUpload={async (file) => openChat(await chats.upload(file))} />
        )}

        {chats.status === 'ready' && canChat && (
          <>
            <ChatView chat={chat} dataset={dataset} isRunning={isRunning} reportRef={reportRef} onCheckAgain={reload}>
              <Suggestions dataset={dataset} disabled={chats.runningId !== null || !isOnline} onAsk={ask} />
            </ChatView>
            <div className="w-full max-w-3xl mx-auto px-4 sm:px-6 pt-2 pb-3 space-y-3">
              {!isOnline && <Alert kind="warning">You are offline. You can read this chat, and send questions when the connection is back.</Alert>}
              {notice?.chatId === chat.id && <Alert kind={notice.kind}>{notice.text}</Alert>}
              <Composer
                value={draft}
                onChange={setDraft}
                onSend={() => ask(draft.trim())}
                onStop={() => chats.stop().catch((error) => showToast(toApiError(error).message, 'error'))}
                isRunning={isRunning}
                isStopping={chats.isStopping}
                blockedReason={!isOnline ? 'Sending is paused.'
                  : chats.runningId !== null && !isRunning ? 'The agent is working in another chat. You can send when it is done.' : undefined}
              />
            </div>
          </>
        )}
      </main>
    </div>
  );
}

interface HeaderProps {
  chat?: AnalysisSession;
  dataset?: Dataset;
  onOpenDrawer: () => void;
  onPrint: () => void;
}

function ChatHeader({ chat, dataset, onOpenDrawer, onPrint }: HeaderProps) {
  const about = dataset && `${(dataset.row_count ?? 0).toLocaleString()} rows, ${dataset.col_count} columns in ${dataset.name}`;
  return (
    <header className="h-16 shrink-0 px-3 sm:px-6 flex items-center gap-2 border-b border-line bg-surface">
      <button type="button" onClick={onOpenDrawer} aria-label="Open chats" className={buttonStyle('ghost', 'icon', 'md:hidden shrink-0')}>
        <MenuIcon className="size-5" />
      </button>
      <div className="flex-1 min-w-0">
        <h1 className="font-semibold truncate" title={chat?.title}>{chat?.title ?? 'New chat'}</h1>
        {about && <p className="text-xs text-muted truncate" title={about}>{about}</p>}
      </div>
      {chat && chat.messages.length > 0 && (
        <Menu
          label="Export"
          trigger={<>Export<ChevronDown className="size-4" /></>}
          triggerClass={buttonStyle('secondary', 'sm')}
          items={[
            { label: 'Markdown file', icon: <FileText />, onSelect: () => exportMarkdown(chat, dataset?.name) },
            { label: 'Print or save as PDF', icon: <Printer />, onSelect: onPrint },
          ]}
        />
      )}
    </header>
  );
}

function nextUtcMidnight(): string {
  const now = new Date();
  const midnight = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
  return midnight.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}
