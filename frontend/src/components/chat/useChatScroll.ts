import { useEffect, useLayoutEffect, useRef, useState } from 'react';

/**
 * Follows new content at the bottom, but never when the user has scrolled up.
 * When the agent is done, the view moves to the start of the answer.
 */
export function useChatScroll(chatId: number, isRunning: boolean) {
  const scroller = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  const wasRunning = useRef(false);
  const [isAway, setIsAway] = useState(false);

  const toBottom = () => {
    follow.current = true;
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
  };

  useLayoutEffect(toBottom, [chatId]);

  useEffect(() => {
    const observer = new ResizeObserver(() => { if (follow.current) toBottom(); });
    observer.observe(content.current!);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    if (isRunning && !wasRunning.current) toBottom(); // a new question was sent
    if (!isRunning && wasRunning.current && follow.current) {
      follow.current = false;
      const questions = content.current!.querySelectorAll('[data-question]');
      const last = questions[questions.length - 1] as HTMLElement | undefined;
      if (last) scroller.current!.scrollTo({ top: last.offsetTop - 16 });
    }
    wasRunning.current = isRunning;
  }, [isRunning]);

  const onScroll = () => {
    const { scrollHeight, scrollTop, clientHeight } = scroller.current!;
    const distance = scrollHeight - scrollTop - clientHeight;
    if (distance >= 80) follow.current = false;
    else if (isRunning) follow.current = true;
    setIsAway(distance > 240);
  };

  return { scroller, content, onScroll, isAway, toBottom };
}
