import { db, emailsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { openai } from "@workspace/integrations-openai-ai-server";

export async function triageEmailRow(id: number): Promise<void> {
  const [email] = await db.select().from(emailsTable).where(eq(emailsTable.id, id));
  if (!email) return;

  const completion = await openai.chat.completions.create({
    model: "gpt-5.4",
    max_completion_tokens: 600,
    messages: [
      {
        role: "system",
        content:
          "You are the executive assistant for Seger L. Tyler at Yellow Rose Swag & Design, LLC. Triage the email. Return strict JSON only with keys: priority (urgent|high|normal|low), category (client|prospect|vendor|internal|billing|newsletter|personal|spam), summary (one or two sentences, no greetings). Use 'urgent' only when there is a same-day deadline or a paying client with an active issue.",
      },
      {
        role: "user",
        content: `From: ${email.fromName} <${email.fromEmail}>\nSubject: ${email.subject}\n\n${email.body.slice(0, 8000)}`,
      },
    ],
    response_format: { type: "json_object" },
  });

  const raw = completion.choices[0]?.message?.content ?? "{}";
  let parsed: { priority?: string; category?: string; summary?: string } = {};
  try {
    parsed = JSON.parse(raw);
  } catch {
    parsed = { summary: raw };
  }
  const validPriorities = ["urgent", "high", "normal", "low"];
  const priority = validPriorities.includes(parsed.priority ?? "")
    ? (parsed.priority as string)
    : email.priority;
  const category = parsed.category || email.category;
  const summary = parsed.summary || email.aiSummary || "";

  await db
    .update(emailsTable)
    .set({ priority, category, aiSummary: summary })
    .where(eq(emailsTable.id, id));
}
