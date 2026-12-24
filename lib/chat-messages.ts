import { convertToModelMessages, safeValidateUIMessages, type UIMessage } from "ai";

/** The conversation in the model's format, or null if a posted answer isn't shaped like one of ours. */
export async function toModelMessages(messages: UIMessage[]) {
  try {
    const checked = await safeValidateUIMessages({ messages });
    if (!checked.success) return null;
    // Pressing Stop leaves a lookup without its result. Skip it, so the next question still works.
    return await convertToModelMessages(checked.data, { ignoreIncompleteToolCalls: true });
  } catch {
    return null;
  }
}
