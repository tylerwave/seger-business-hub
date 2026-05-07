import { openai } from "@workspace/integrations-openai-ai-server";
import { ObjectStorageService } from "./objectStorage";
import { logger } from "./logger";

const objectStorageService = new ObjectStorageService();

type AnalysisResult = {
  docType: string | null;
  parties: string | null;
  amount: string | null;
  date: string | null;
  summary: string | null;
  tags: string[];
};

const EMPTY: AnalysisResult = {
  docType: null,
  parties: null,
  amount: null,
  date: null,
  summary: null,
  tags: [],
};

// Cap in-memory analysis at 10 MB to avoid DoS / memory exhaustion.
// Anything larger is skipped — Anthony can re-tag manually with a smaller copy.
const MAX_ANALYZE_BYTES = 10 * 1024 * 1024;

async function downloadBytes(objectPath: string): Promise<Buffer | null> {
  try {
    const file = await objectStorageService.getObjectEntityFile(objectPath);
    try {
      const [meta] = await file.getMetadata();
      const declared = Number(meta?.size ?? 0);
      if (declared > MAX_ANALYZE_BYTES) {
        logger.info({ objectPath, declared }, "documentAnalyzer: skipping (file too large)");
        return null;
      }
    } catch {
      // metadata fetch failed — fall through to streaming with the same cap
    }

    const response = await objectStorageService.downloadObject(file);
    if (!response.body) return null;
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > MAX_ANALYZE_BYTES) {
        try {
          await reader.cancel();
        } catch {
          /* ignore */
        }
        logger.info({ objectPath, total }, "documentAnalyzer: aborted (exceeded max size)");
        return null;
      }
      chunks.push(value);
    }
    const buf = Buffer.alloc(total);
    let offset = 0;
    for (const chunk of chunks) {
      buf.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return buf;
  } catch (err) {
    logger.warn({ err, objectPath }, "documentAnalyzer: download failed");
    return null;
  }
}

async function extractPdfText(buf: Buffer): Promise<string> {
  try {
    const mod: any = await import("pdf-parse");
    const pdfParse = mod.default ?? mod;
    const result = await pdfParse(buf);
    return (result?.text ?? "").slice(0, 6000);
  } catch (err) {
    logger.warn({ err }, "documentAnalyzer: pdf-parse failed");
    return "";
  }
}

function parseAiJson(raw: string): Partial<AnalysisResult> {
  try {
    const cleaned = raw
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/```\s*$/i, "")
      .trim();
    const obj = JSON.parse(cleaned);
    if (!obj || typeof obj !== "object") return {};
    return {
      docType: typeof obj.docType === "string" ? obj.docType : null,
      parties: typeof obj.parties === "string" ? obj.parties : null,
      amount: typeof obj.amount === "string" ? obj.amount : null,
      date: typeof obj.date === "string" ? obj.date : null,
      summary: typeof obj.summary === "string" ? obj.summary : null,
      tags: Array.isArray(obj.tags) ? obj.tags.filter((t: unknown) => typeof t === "string").slice(0, 8) : [],
    };
  } catch {
    return {};
  }
}

const SYSTEM_PROMPT =
  "You analyze business documents for an executive's dashboard. Return STRICT JSON with keys: docType (one of: Invoice, Contract, Proposal, Receipt, Statement, Letter, Report, Resume, ID, Business Card, Other), parties (comma-separated names of people/companies involved, or null), amount (the dollar amount with currency symbol, or null), date (YYYY-MM-DD if you can find a clear date, or null), summary (one short sentence, max 140 chars), tags (3 to 6 short lowercase tags useful for search). Never invent values — use null when unknown. No markdown, no commentary, just JSON.";

export async function analyzeDocument(
  objectPath: string,
  contentType: string,
  filename: string,
): Promise<AnalysisResult> {
  try {
    if (contentType === "application/pdf") {
      const buf = await downloadBytes(objectPath);
      if (!buf) return EMPTY;
      const text = await extractPdfText(buf);
      if (!text.trim()) return EMPTY;
      const completion = await openai.chat.completions.create({
        model: "gpt-5.4",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: `Filename: ${filename}\n\nDocument text:\n${text}` },
        ],
      });
      const raw = completion.choices[0]?.message?.content ?? "";
      return { ...EMPTY, ...parseAiJson(raw) };
    }

    if (contentType.startsWith("image/")) {
      const buf = await downloadBytes(objectPath);
      if (!buf) return EMPTY;
      const dataUrl = `data:${contentType};base64,${buf.toString("base64")}`;
      const completion = await openai.chat.completions.create({
        model: "gpt-5.4",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          {
            role: "user",
            content: [
              { type: "text", text: `Filename: ${filename}` },
              { type: "image_url", image_url: { url: dataUrl } },
            ] as any,
          },
        ],
      });
      const raw = completion.choices[0]?.message?.content ?? "";
      return { ...EMPTY, ...parseAiJson(raw) };
    }

    // Plain text fallback
    if (contentType.startsWith("text/")) {
      const buf = await downloadBytes(objectPath);
      if (!buf) return EMPTY;
      const text = buf.toString("utf-8").slice(0, 6000);
      const completion = await openai.chat.completions.create({
        model: "gpt-5.4",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: `Filename: ${filename}\n\nText:\n${text}` },
        ],
      });
      const raw = completion.choices[0]?.message?.content ?? "";
      return { ...EMPTY, ...parseAiJson(raw) };
    }

    return EMPTY;
  } catch (err) {
    logger.warn({ err, objectPath }, "documentAnalyzer: analyze failed");
    return EMPTY;
  }
}
