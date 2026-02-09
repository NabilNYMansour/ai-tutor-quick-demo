"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import type { UIMessage } from "ai";
import CodeMirror from "@uiw/react-codemirror";
import { javascript } from "@codemirror/lang-javascript";
import { useCallback, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import {
  Message,
  MessageContent,
  MessageResponse,
} from "@/components/ai-elements/message";
import {
  PromptInput,
  PromptInputFooter,
  PromptInputSubmit,
  PromptInputTextarea,
} from "@/components/ai-elements/prompt-input";
import { DEFAULT_LAB } from "@/lib/lab";

const FEEDBACK_TRIGGER_CHANGE = 10;

function getMessageText(message: UIMessage): string {
  return message.parts
    .filter((p): p is { type: "text"; text: string } => p.type === "text")
    .map((p) => p.text)
    .join("");
}

function isFeedbackMessage(msg: UIMessage): boolean {
  const meta = msg.metadata as { feedback?: boolean } | undefined;
  return meta?.feedback === true;
}

export default function TutorPage() {
  const [code, setCode] = useState(DEFAULT_LAB.initialCode);
  const [output, setOutput] = useState<string>("");
  const lastSentLengthRef = useRef(0);
  const feedbackTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { messages, sendMessage, status, stop, error, clearError } = useChat({
    transport: new DefaultChatTransport({ api: "/api/chat" }),
  });

  const labPrompt = DEFAULT_LAB.prompt;

  const handleSendChat = useCallback(
    (text: string) => {
      if (!text.trim()) return;
      sendMessage(
        { text: text.trim() },
        { body: { studentCode: code, labPrompt } }
      );
    },
    [code, labPrompt, sendMessage]
  );

  const sendFeedbackRequest = useCallback(() => {
    if (status !== "ready") return;
    sendMessage(
      { text: "", metadata: { feedback: true } },
      { body: { studentCode: code, labPrompt } }
    );
    lastSentLengthRef.current = code.length;
  }, [code, labPrompt, sendMessage, status]);

  const handleCodeChange = useCallback(
    (value: string) => {
      setCode(value);
      const prev = lastSentLengthRef.current;
      if (Math.abs(value.length - prev) >= FEEDBACK_TRIGGER_CHANGE) {
        if (feedbackTimeoutRef.current) {
          clearTimeout(feedbackTimeoutRef.current);
        }
        feedbackTimeoutRef.current = setTimeout(() => {
          feedbackTimeoutRef.current = null;
          sendFeedbackRequest();
        }, 400);
      }
    },
    [sendFeedbackRequest]
  );

  const handleRun = useCallback(() => {
    const lines: string[] = [];
    const originalLog = console.log;
    console.log = (...args: unknown[]) => {
      lines.push(args.map((a) => String(a)).join(" "));
    };
    try {
      const fn = new Function(code);
      fn();
    } catch (err) {
      lines.push(String(err));
    } finally {
      console.log = originalLog;
      setOutput(lines.join("\n") || "(no output)");
    }
  }, [code]);

  const visibleMessages = messages.filter(
    (m) => m.role === "assistant" || !isFeedbackMessage(m)
  );

  return (
    <div className="flex h-dvh">
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="border-b px-4 py-2">
          <h1 className="font-semibold text-lg">{DEFAULT_LAB.title}</h1>
        </header>
        <main className="flex min-h-0 flex-1 flex-col gap-4 p-4">
          <div className="rounded-md border bg-muted/30 p-3 text-sm">
            <p className="text-muted-foreground whitespace-pre-wrap">
              {DEFAULT_LAB.prompt}
            </p>
          </div>
          <div className="flex min-h-0 flex-1 flex-col gap-2">
            <div className="min-h-[200px] overflow-hidden rounded-md border">
              <CodeMirror
                value={code}
                onChange={handleCodeChange}
                extensions={[javascript()]}
                basicSetup={{ lineNumbers: true }}
                theme="dark"
                className="h-full min-h-[200px] text-sm"
              />
            </div>
            <div className="flex gap-2">
              <Button onClick={handleRun} size="sm">
                Run
              </Button>
            </div>
            {output && (
              <pre className="bg-muted max-h-40 overflow-auto rounded-md border p-3 text-sm">
                {output}
              </pre>
            )}
          </div>
        </main>
      </div>

      <aside className="flex w-full max-w-md flex-col border-l bg-muted/20">
        <div className="border-b px-3 py-2">
          <h2 className="font-medium text-sm">AI Tutor</h2>
        </div>
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          {error && (
            <div className="bg-destructive/10 text-destructive flex items-center justify-between gap-2 border-b border-destructive/20 p-2 text-sm">
              <span>Something went wrong. Try again.</span>
              <Button size="sm" variant="ghost" onClick={clearError}>
                Dismiss
              </Button>
            </div>
          )}
          <Conversation className="min-h-0 flex-1">
            <ScrollArea className="flex-1">
              <ConversationContent>
                {visibleMessages.length === 0 && !error ? (
                  <p className="text-muted-foreground py-4 text-sm">
                    Ask a question or keep typing in the editor. The tutor may
                    send hints as you code.
                  </p>
                ) : (
                  visibleMessages.map((message) => (
                    <Message
                      key={message.id}
                      from={message.role as "user" | "assistant"}
                    >
                      <MessageContent>
                        <MessageResponse>
                          {getMessageText(message)}
                        </MessageResponse>
                      </MessageContent>
                    </Message>
                  ))
                )}
              </ConversationContent>
            </ScrollArea>
            <ConversationScrollButton />
          </Conversation>
          <div className="border-t p-2">
            <PromptInput
              onSubmit={async (msg) => {
                handleSendChat(msg.text ?? "");
              }}
            >
              <PromptInputTextarea
                placeholder="Ask the tutor..."
                disabled={status !== "ready"}
              />
              <PromptInputFooter>
                <div />
                <PromptInputSubmit
                  status={status}
                  onStop={stop}
                  disabled={status !== "ready"}
                />
              </PromptInputFooter>
            </PromptInput>
          </div>
        </div>
      </aside>
    </div>
  );
}
