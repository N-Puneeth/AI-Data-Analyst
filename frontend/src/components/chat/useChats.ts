import { useEffect, useState } from 'react';
import { agentApi, ConnectionLostError, datasetsApi, sessionsApi } from '../../services/api';
import { toApiError, type ApiError } from '../../services/errors';
import type { AgentStep, AnalysisSession, ConversationMessage, Dataset } from '../../types';

const fetchAll = () => Promise.all([sessionsApi.list(), datasetsApi.list()]);

/** All chats and datasets of the user, and the actions on them. */
export function useChats() {
  const [chats, setChats] = useState<AnalysisSession[]>([]);
  const [datasets, setDatasets] = useState<Dataset[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [runningId, setRunningId] = useState<number | null>(null);
  const [isStopping, setIsStopping] = useState(false);

  useEffect(() => {
    if (status !== 'loading') return;
    fetchAll()
      .then(([allChats, allDatasets]) => {
        setChats(allChats);
        setDatasets(allDatasets);
        setStatus('ready');
      })
      .catch(() => setStatus('error'));
  }, [status]);

  const reload = async () => {
    const [allChats, allDatasets] = await fetchAll();
    setChats(allChats);
    setDatasets(allDatasets);
  };

  const updateMessages = (chatId: number, change: (messages: ConversationMessage[]) => ConversationMessage[]) =>
    setChats((all) => all.map((chat) => (chat.id === chatId ? { ...chat, messages: change(chat.messages) } : chat)));

  /** Throws an ApiError when the server refused the question, for example because of the daily limit. */
  const ask = async (chatId: number, question: string) => {
    const created_at = new Date().toISOString();
    const localId = `local-${Date.now()}`;
    const questionId = `${localId}-question`;
    const steps: AgentStep[] = [];
    const update = (changes: Partial<ConversationMessage>) =>
      updateMessages(chatId, (all) => all.map((m) => (m.id === localId ? { ...m, ...changes } : m)));

    updateMessages(chatId, (all) => [
      ...all,
      { id: questionId, role: 'user', content: question, created_at },
      { id: localId, role: 'ai', content: '', execution_status: 'running', created_at },
    ]);
    setRunningId(chatId);

    try {
      update(await agentApi.analyze(question, chatId, (step) => {
        steps[step.id - 1] = step; // a step arrives twice: when it starts and when it ends
        update({ run: { steps: [...steps], attempts: [], output: '', input_tokens: 0, output_tokens: 0, seconds: 0 } });
      }));
    } catch (error) {
      if (error instanceof ConnectionLostError) {
        update({ role: 'error', execution_status: 'lost', content: 'The connection was lost. The agent keeps working on the server.' });
      } else if ((error as ApiError).fields) {
        updateMessages(chatId, (all) => all.filter((m) => m.id !== localId && m.id !== questionId));
        throw error;
      } else {
        update({ role: 'error', execution_status: 'error', content: (error as Error).message });
      }
    } finally {
      setRunningId(null);
      setIsStopping(false);
    }
  };

  const stop = async () => {
    if (runningId === null) return;
    setIsStopping(true);
    try {
      await agentApi.stop(runningId);
    } catch (error) {
      setIsStopping(false);
      throw toApiError(error);
    }
  };

  /** Upload a file and open a new chat for it. */
  const upload = async (file: File): Promise<number> => {
    const datasetId = await datasetsApi.upload(file);
    const title = file.name.replace(/\.(csv|xlsx)$/i, '').slice(0, 100);
    const chat = await sessionsApi.create(title, datasetId);
    setDatasets(await datasetsApi.list());
    setChats((all) => [chat, ...all]);
    return chat.id;
  };

  const rename = async (chatId: number, title: string) => {
    await sessionsApi.rename(chatId, title);
    setChats((all) => all.map((chat) => (chat.id === chatId ? { ...chat, title } : chat)));
  };

  /** Delete a chat, and its file when no other chat uses it. */
  const remove = async (chat: AnalysisSession) => {
    await sessionsApi.delete(chat.id);
    const others = chats.filter((other) => other.id !== chat.id);
    setChats((all) => all.filter((other) => other.id !== chat.id));
    if (chat.dataset_id !== null && !others.some((other) => other.dataset_id === chat.dataset_id)) {
      await datasetsApi.delete(chat.dataset_id);
    }
  };

  return { status, chats, datasets, runningId, isStopping, retry: () => setStatus('loading'), reload, ask, stop, upload, rename, remove };
}
