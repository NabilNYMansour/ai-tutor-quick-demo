/**
 * Builds the system prompt for the AI tutor.
 * Used for both normal chat and code-feedback requests.
 */
export function buildTutorSystemPrompt(options: {
  labPrompt?: string;
  studentCode?: string;
}): string {
  const { labPrompt = "", studentCode = "" } = options;

  const tutorRules = `You are a patient coding tutor helping a student complete a lab. Your role is to guide them with hints and questions—never give the full solution or complete code. If they are stuck, suggest a small next step or ask a leading question. If their approach is on the right track, briefly encourage them. Keep responses concise.`;

  const labSection = labPrompt
    ? `\n\n## Lab\n${labPrompt}`
    : "";

  const codeSection =
    studentCode !== undefined && studentCode !== ""
      ? `\n\n## Student's current code\n\`\`\`javascript\n${studentCode}\n\`\`\``
      : "\n\n## Student's current code\n(No code yet.)";

  return `${tutorRules}${labSection}${codeSection}`;
}

/** Synthetic user message used when the student's code was updated (feedback trigger). */
export const CODE_FEEDBACK_PROMPT =
  "The student's code was just updated. If you notice that the student is stuck, output a brief hint. Otherwise, if you see the student is on the right track, output nothing.";
