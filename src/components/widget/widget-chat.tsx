"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { SendHorizontal, ThumbsDown, ThumbsUp } from "lucide-react";
import { MessageCards } from "@/components/chat/cards";
import { MessageBubble } from "@/components/chat/message-bubble";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { StoreLanguage } from "@/core/store/schema";
import type { WidgetConfig } from "@/core/widget/schema";
import { WIDGET_STRINGS } from "@/core/widget/strings";
import { cn } from "@/lib/utils";
import { ChatFrame, ReplyChips } from "./chat-frame";
import {
  EMPTY_SESSION,
  loadSession,
  saveSession,
  sendFeedback,
  sendMessage,
  type BotMessage,
  type SendError,
} from "./chat-session";

const noSubscription = () => () => {};

/** The chat reads the browser's storage first, so it renders in the browser only. */
export function WidgetChat({ config }: { config: WidgetConfig }) {
  const inBrowser = useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  );
  return inBrowser ? <Chat config={config} /> : null;
}

/** Asks the page around the iframe to hide the chat (see src/widget/loader.ts). */
function closeWidget() {
  window.parent.postMessage({ type: "shelftalk:close" }, "*");
}

function Chat({ config }: { config: WidgetConfig }) {
  const { publicKey: key } = config;
  const [session, setSession] = useState(() => loadSession(key));
  const [draft, setDraft] = useState("");
  /** The message being answered, or the one that failed. */
  const [sending, setSending] = useState<{ text: string; error: SendError | null } | null>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  /** Answers that arrive after "start again" belong to the old chat. */
  const round = useRef(0);

  const { messages } = session;
  const lastReply = messages.findLast((m) => m.role === "bot")?.reply;
  const language: StoreLanguage = lastReply?.language ?? config.language;
  const t = WIDGET_STRINGS[language];
  const pending = sending !== null && sending.error === null;
  const framed = window.parent !== window;

  useEffect(() => saveSession(key, session), [key, session]);

  useEffect(() => {
    const log = logRef.current;
    const last = log?.lastElementChild as HTMLElement | null;
    if (!log || !last || messages.length === 0) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Shows the newest message from its start when it's taller than the window.
    log.scrollTo({ top: last.offsetTop - 12, behavior: calm ? "auto" : "smooth" });
  }, [messages.length, sending]);

  useEffect(() => {
    // Opening the keyboard by itself would hide the chat on phones.
    const focusInput = () => {
      if (window.matchMedia("(pointer: fine)").matches) inputRef.current?.focus();
    };
    const onMessage = (event: MessageEvent) => {
      if (event.source === window.parent && event.data?.type === "shelftalk:open") focusInput();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && framed) closeWidget();
    };
    window.addEventListener("message", onMessage);
    window.addEventListener("keydown", onKey);
    if (framed) focusInput();
    return () => {
      window.removeEventListener("message", onMessage);
      window.removeEventListener("keydown", onKey);
    };
  }, [framed]);

  async function deliver(text: string) {
    const current = round.current;
    setSending({ text, error: null });
    const result = await sendMessage({ key, conversationId: session.conversationId, text });
    if (current !== round.current) return;
    if (!result.ok) return setSending({ text, error: result.error });
    const { reply } = result;
    setSending(null);
    setSession((s) => ({
      conversationId: reply.conversationId,
      messages: [...s.messages, { id: reply.messageId, role: "bot", reply, feedback: null }],
    }));
  }

  /** `shown` differs from `text` when an option chip sends its number. */
  function send(text: string, shown = text) {
    const message = text.trim();
    if (!message || pending) return;
    const id = `c-${Date.now()}`;
    setSession((s) => ({
      ...s,
      messages: [...s.messages, { id, role: "customer", text: shown.trim() }],
    }));
    void deliver(message);
  }

  function restart() {
    round.current++;
    setSending(null);
    setSession(EMPTY_SESSION);
    inputRef.current?.focus();
  }

  async function rate(message: BotMessage, value: 1 | -1) {
    const next = message.feedback === value ? null : value;
    const apply = (feedback: 1 | -1 | null) =>
      setSession((s) => ({
        ...s,
        messages: s.messages.map((m) =>
          m.role === "bot" && m.id === message.id ? { ...m, feedback } : m,
        ),
      }));
    apply(next);
    if (!(await sendFeedback({ key, messageId: message.id, value: next }))) apply(message.feedback);
  }

  return (
    <ChatFrame
      color={config.color}
      botName={config.botName}
      language={language}
      logRef={logRef}
      onRestart={messages.length > 0 ? restart : undefined}
      onClose={framed ? closeWidget : undefined}
      className="h-dvh"
      footer={
        <Composer
          inputRef={inputRef}
          value={draft}
          onChange={setDraft}
          language={language}
          blocked={pending}
          onSubmit={() => {
            send(draft);
            setDraft("");
          }}
        />
      }
    >
      <Welcome text={config.welcome[language]}>
        {messages.length === 0 && (
          <ReplyChips items={config.suggestions} onPick={(text) => send(text)} />
        )}
      </Welcome>
      {messages.map((message, i) => {
        if (message.role === "customer") {
          return (
            <MessageBubble key={message.id} role="customer" className="text-[15px]">
              <span className="sr-only">{t.you}: </span>
              {message.text}
            </MessageBubble>
          );
        }
        const { reply } = message;
        const isLast = i === messages.length - 1;
        return (
          <div key={message.id} lang={reply.language}>
            <MessageBubble
              role="bot"
              className="text-[15px]"
              footer={
                <div className="space-y-2">
                  <MessageCards
                    cards={reply.cards}
                    language={reply.language}
                    disabled={!isLast}
                    onChoice={(index, label) => send(String(index), label)}
                  />
                  <Feedback message={message} onRate={rate} />
                  {isLast && (
                    <ReplyChips items={reply.quickReplies} onPick={(text) => send(text)} />
                  )}
                </div>
              }
            >
              {reply.text}
            </MessageBubble>
          </div>
        );
      })}
      {pending && <Typing key={messages.length} language={language} />}
      {sending?.error && (
        <div role="alert" className="flex flex-wrap items-center justify-end gap-2 text-sm">
          <span className="text-destructive">{t[sending.error]}</span>
          {sending.error !== "busy" && (
            <Button type="button" variant="outline" onClick={() => void deliver(sending.text)}>
              {t.retry}
            </Button>
          )}
        </div>
      )}
    </ChatFrame>
  );
}

export function Composer({
  inputRef,
  value,
  onChange,
  onSubmit,
  language,
  blocked,
}: {
  inputRef?: React.Ref<HTMLInputElement>;
  value: string;
  onChange?: (value: string) => void;
  onSubmit?: () => void;
  language: StoreLanguage;
  /** While a reply is on its way. Typing the next question stays possible. */
  blocked?: boolean;
}) {
  const t = WIDGET_STRINGS[language];
  const cannotSend = blocked || !value.trim();
  return (
    <form
      className="flex gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (!cannotSend) onSubmit?.();
      }}
    >
      {/* 16 px text: iPhones zoom into smaller inputs. */}
      <Input
        ref={inputRef}
        value={value}
        onChange={(event) => onChange?.(event.target.value)}
        placeholder={t.placeholder}
        aria-label={t.placeholder}
        maxLength={500}
        autoComplete="off"
        enterKeyHint="send"
        className="h-11 text-base md:text-base"
      />
      <Button type="submit" className="size-11" aria-label={t.send} aria-disabled={cannotSend}>
        <SendHorizontal className="size-5" aria-hidden />
      </Button>
    </form>
  );
}

export function Welcome({ text, children }: { text: string; children?: ReactNode }) {
  return (
    <div className="space-y-3">
      <MessageBubble role="bot" className="text-[15px]">
        {text}
      </MessageBubble>
      {children}
    </div>
  );
}

function Feedback({
  message,
  onRate,
}: {
  message: BotMessage;
  onRate: (message: BotMessage, value: 1 | -1) => void;
}) {
  const t = WIDGET_STRINGS[message.reply.language];
  const options = [
    { value: 1 as const, label: t.helpful, Icon: ThumbsUp },
    { value: -1 as const, label: t.notHelpful, Icon: ThumbsDown },
  ];
  return (
    <div className="mt-1 flex items-center gap-1">
      {options.map(({ value, label, Icon }) => {
        const chosen = message.feedback === value;
        return (
          <Button
            key={value}
            type="button"
            size="icon"
            variant="ghost"
            aria-label={label}
            aria-pressed={chosen}
            title={label}
            className={cn("text-muted-foreground", chosen && "text-foreground")}
            onClick={() => onRate(message, value)}
          >
            <Icon className={cn(chosen && "fill-current")} aria-hidden />
          </Button>
        );
      })}
      {message.feedback && <span className="text-xs text-muted-foreground">{t.thanks}</span>}
    </div>
  );
}

function Typing({ language }: { language: StoreLanguage }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 4_000);
    return () => clearTimeout(timer);
  }, []);
  const t = WIDGET_STRINGS[language];
  return (
    <MessageBubble role="bot">
      <span className="flex min-h-5 items-center gap-1.5 text-muted-foreground">
        <span className="flex gap-1" aria-hidden>
          {[0, 150, 300].map((delay) => (
            <span
              key={delay}
              className="size-1.5 rounded-full bg-current motion-safe:animate-bounce"
              style={{ animationDelay: `${delay}ms` }}
            />
          ))}
        </span>
        <span className={cn(!slow && "sr-only")}>{slow ? t.slow : t.typing}</span>
      </span>
    </MessageBubble>
  );
}
