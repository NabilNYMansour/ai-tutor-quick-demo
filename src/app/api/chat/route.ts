import { openai } from "@ai-sdk/openai";
import {
  convertToModelMessages,
  streamText,
  type UIMessage,
} from "ai";
import { buildTutorSystemPrompt, CODE_FEEDBACK_PROMPT } from "@/lib/prompts";

export const maxDuration = 30;

type ChatBody = {
  messages: UIMessage[];
  studentCode?: string;
  labPrompt?: string;
};

function isFeedbackMessage(msg: UIMessage): boolean {
  const meta = msg.metadata as { feedback?: boolean } | undefined;
  return meta?.feedback === true;
}

export async function POST(req: Request) {
  const body = (await req.json()) as ChatBody;
  const { messages, studentCode = "", labPrompt = "" } = body;

  if (!Array.isArray(messages)) {
    return new Response("Bad Request", { status: 400 });
  }

  const system = buildTutorSystemPrompt({ labPrompt, studentCode });
  const model = openai(process.env.OPENAI_API_MODEL ?? "gpt-4o-mini");

  const lastMessage = messages[messages.length - 1];
  const isFeedback = lastMessage && isFeedbackMessage(lastMessage);

  let modelMessages;

  if (isFeedback) {
    const preceding = messages.slice(0, -1);
    const converted = await convertToModelMessages(preceding);
    modelMessages = [
      ...converted,
      { role: "user" as const, content: CODE_FEEDBACK_PROMPT },
    ];
  } else {
    modelMessages = await convertToModelMessages(messages);
  }

  const result = streamText({
    model,
    system,
    messages: modelMessages,
  });

  return result.toUIMessageStreamResponse();
}
