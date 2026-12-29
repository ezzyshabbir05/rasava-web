import {
  ArrowUpIcon,
  RotateCcwIcon,
  SquareIcon,
  XIcon,
} from '@/components/icons';
import {
  type FormEvent,
  type KeyboardEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { type AIState, useSimulatedAmplitude } from '@/components/ui/ai-core';
import AIOrbFace from '@/components/ui/ai-orb-face';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import {
  type AiChatContext,
  getPlaceholderReply,
  getSuggestedQuestions,
} from './placeholder-replies';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

const THINKING_DELAY_MS = 650;
const STREAM_INTERVAL_MS = 32;
const DONE_HOLD_MS = 1400;

const STATUS_LABELS: Record<AIState, string> = {
  idle: 'Ready',
  listening: 'Listening…',
  thinking: 'Thinking…',
  streaming: 'Replying…',
  done: 'Done',
  error: 'Error',
};

export interface AiChatWidgetProps {
  /** Base AI state when the chat is idle (for example, "idle" or "thinking"). */
  baseState?: AIState;
  /** Optional contextual status note displayed in the chat header area. */
  statusHint?: string | null;
  /** Highlights the trigger with a small indicator dot when attention is needed. */
  attention?: boolean;
  /** Context used to tailor placeholder answers and starter questions. */
  context?: AiChatContext;
  className?: string;
}

export function AiChatWidget({
  baseState = 'idle',
  statusHint = null,
  attention = false,
  context = {},
  className,
}: AiChatWidgetProps) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [runState, setRunState] = useState<'idle' | 'thinking' | 'streaming' | 'done'>('idle');

  const thinkingTimerRef = useRef<number | null>(null);
  const streamTimerRef = useRef<number | null>(null);
  const doneTimerRef = useRef<number | null>(null);
  const messageIdRef = useRef(0);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  const isBusy = runState === 'thinking' || runState === 'streaming';

  const orbState: AIState = useMemo(() => {
    if (runState === 'thinking' || runState === 'streaming' || runState === 'done') {
      return runState;
    }
    if (open && input.trim().length > 0) {
      return 'listening';
    }
    return baseState;
  }, [baseState, input, open, runState]);

  const simulatedAmplitude = useSimulatedAmplitude(orbState);
  const amplitude =
    orbState === 'streaming' || orbState === 'thinking'
      ? simulatedAmplitude
      : undefined;

  const suggestions = useMemo(
    () => getSuggestedQuestions(context),
    [context.isAdmin, context.isLogin, context.outletName, context.route],
  );

  function clearTimers() {
    if (thinkingTimerRef.current !== null) {
      window.clearTimeout(thinkingTimerRef.current);
      thinkingTimerRef.current = null;
    }
    if (streamTimerRef.current !== null) {
      window.clearInterval(streamTimerRef.current);
      streamTimerRef.current = null;
    }
    if (doneTimerRef.current !== null) {
      window.clearTimeout(doneTimerRef.current);
      doneTimerRef.current = null;
    }
  }

  useEffect(() => clearTimers, []);

  useEffect(() => {
    if (open) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [messages, open, runState]);

  function nextId(prefix: string): string {
    messageIdRef.current += 1;
    return `${prefix}-${messageIdRef.current}`;
  }

  function stopResponse() {
    clearTimers();
    setRunState('idle');
  }

  function resetChat() {
    clearTimers();
    setMessages([]);
    setInput('');
    setRunState('idle');
    inputRef.current?.focus();
  }

  function sendMessage(rawText: string) {
    const text = rawText.trim();
    if (!text || isBusy) return;

    clearTimers();
    setInput('');

    const userMsg: ChatMessage = {
      id: nextId('u'),
      role: 'user',
      content: text,
    };
    const reply = getPlaceholderReply(text, context);
    const assistantId = nextId('a');

    setMessages((prev) => [...prev, userMsg]);
    setRunState('thinking');

    thinkingTimerRef.current = window.setTimeout(() => {
      thinkingTimerRef.current = null;
      const tokens = reply.split(/(\s+)/);
      let cursor = 0;

      setMessages((prev) => [
        ...prev,
        { id: assistantId, role: 'assistant', content: '' },
      ]);
      setRunState('streaming');

      streamTimerRef.current = window.setInterval(() => {
        cursor = Math.min(tokens.length, cursor + 2);
        const partial = tokens.slice(0, cursor).join('');

        setMessages((prev) =>
          prev.map((m) => (m.id === assistantId ? { ...m, content: partial } : m)),
        );

        if (cursor >= tokens.length) {
          if (streamTimerRef.current !== null) {
            window.clearInterval(streamTimerRef.current);
            streamTimerRef.current = null;
          }
          setRunState('done');
          doneTimerRef.current = window.setTimeout(() => {
            doneTimerRef.current = null;
            setRunState('idle');
          }, DONE_HOLD_MS);
        }
      }, STREAM_INTERVAL_MS);
    }, THINKING_DELAY_MS);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    sendMessage(input);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  }

  return (
    <div
      className={cn(
        'fixed right-5 bottom-5 z-40 print:hidden',
        className,
      )}
    >
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label={open ? 'Close Rasava AI chat' : 'Open Rasava AI chat'}
            className={cn(
              'relative rounded-full outline-none transition-transform duration-200 hover:scale-105 active:scale-95',
              'focus-visible:ring-ring focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-background',
            )}
          >
            <AIOrbFace
              state={orbState}
              amplitude={amplitude}
              size={64}
            />
            {attention && !open ? (
              <span
                aria-hidden
                className="bg-warning ring-background absolute top-1 right-1 size-3 rounded-full ring-2"
              />
            ) : null}
          </button>
        </PopoverTrigger>

        <PopoverContent
          side="top"
          align="end"
          sideOffset={12}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            inputRef.current?.focus();
          }}
          className="flex h-[min(34rem,calc(100vh-7rem))] w-[min(24rem,calc(100vw-2.5rem))] flex-col overflow-hidden rounded-2xl p-0 shadow-xl"
        >
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <AIOrbFace
                state={orbState}
                amplitude={amplitude}
                gaze={false}
                size={36}
                className="shrink-0"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="truncate text-sm font-semibold">Rasava AI</p>
                  <Badge variant="secondary" className="text-[10px]">
                    Placeholder
                  </Badge>
                </div>
                <p className="text-muted-foreground text-xs">
                  {STATUS_LABELS[orbState]}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              {messages.length > 0 ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={resetChat}
                  aria-label="Clear conversation"
                >
                  <RotateCcwIcon className="size-3.5" />
                </Button>
              ) : null}
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setOpen(false)}
                aria-label="Close chat"
              >
                <XIcon className="size-4" />
              </Button>
            </div>
          </div>

          <Separator />

          {attention && statusHint ? (
            <div className="bg-muted/60 text-foreground border-b px-4 py-2 text-xs">
              {statusHint}
            </div>
          ) : null}

          <ScrollArea className="min-h-0 flex-1 overflow-hidden">
            <div className="flex flex-col gap-3 p-4">
              {messages.length === 0 ? (
                <div className="flex flex-col gap-4 py-4">
                  <div className="space-y-1">
                    <p className="text-sm font-medium">
                      Ask a question about Rasava Cloud
                    </p>
                    <p className="text-muted-foreground text-xs leading-relaxed">
                      {statusHint
                        ? `${statusHint}. `
                        : ''}
                      Live AI is not wired up yet — replies are local placeholders.
                    </p>
                  </div>

                  <div className="flex flex-col gap-2">
                    {suggestions.map((prompt) => (
                      <Button
                        key={prompt}
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-auto justify-start px-3 py-2 text-left text-xs font-normal whitespace-normal"
                        onClick={() => sendMessage(prompt)}
                      >
                        {prompt}
                      </Button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((message) => (
                  <div
                    key={message.id}
                    className={cn(
                      'flex',
                      message.role === 'user' ? 'justify-end' : 'justify-start',
                    )}
                  >
                    <div
                      className={cn(
                        'max-w-[85%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed whitespace-pre-wrap',
                        message.role === 'user'
                          ? 'bg-primary text-primary-foreground rounded-br-sm'
                          : 'bg-muted text-foreground rounded-bl-sm',
                      )}
                    >
                      {message.content}
                    </div>
                  </div>
                ))
              )}

              {runState === 'thinking' ? (
                <div className="flex justify-start">
                  <div className="bg-muted text-muted-foreground inline-flex items-center gap-1.5 rounded-2xl rounded-bl-sm px-3.5 py-2.5 text-xs">
                    <span className="size-1.5 animate-pulse rounded-full bg-current" />
                    <span className="size-1.5 animate-pulse rounded-full bg-current [animation-delay:150ms]" />
                    <span className="size-1.5 animate-pulse rounded-full bg-current [animation-delay:300ms]" />
                  </div>
                </div>
              ) : null}

              <div ref={bottomRef} />
            </div>
          </ScrollArea>

          <Separator />

          <form onSubmit={handleSubmit} className="flex flex-col gap-2 p-3">
            <div className="flex items-end gap-2">
              <Textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask anything…"
                rows={1}
                disabled={isBusy}
                className="max-h-28 min-h-9 resize-none py-2 text-sm"
                aria-label="Message Rasava AI"
              />
              {isBusy ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="icon"
                  onClick={stopResponse}
                  aria-label="Stop response"
                >
                  <SquareIcon className="size-3.5 fill-current" />
                </Button>
              ) : (
                <Button
                  type="submit"
                  size="icon"
                  disabled={input.trim().length === 0}
                  aria-label="Send message"
                >
                  <ArrowUpIcon className="size-4" />
                </Button>
              )}
            </div>
            <p className="text-muted-foreground px-1 text-[11px]">
              Placeholder mode — live AI integration coming later.
            </p>
          </form>
        </PopoverContent>
      </Popover>
    </div>
  );
}
