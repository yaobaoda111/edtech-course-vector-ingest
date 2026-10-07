import OpenAI from "openai";
import type { CourseChunk } from "./course_chunking.ts";

const baseURL = "https://api.infrai.cc/v1";

type Envelope<T> = { ok: boolean; data?: T; error?: { code?: string; message?: string }; metadata?: unknown };

export class InfraiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function retryDelay(response: Response, attempt: number): number {
  const retryAfter = response.headers.get("retry-after");
  if (retryAfter) {
    const seconds = Number(retryAfter);
    if (Number.isFinite(seconds)) return seconds * 1_000;
  }
  return 250 * 2 ** attempt;
}

const pause = (milliseconds: number) => new Promise((resolve) => setTimeout(resolve, milliseconds));

export class InfraiCourseIndex {
  private readonly openai: OpenAI;
  private readonly apiKey: string;
  private readonly fetcher: typeof fetch;

  constructor(apiKey: string, fetcher: typeof fetch = fetch) {
    this.apiKey = apiKey;
    this.fetcher = fetcher;
    this.openai = new OpenAI({ apiKey, baseURL });
  }

  private async request<T>(path: "/pdf/parse", body: object): Promise<T> {
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const response = await this.fetcher(`${baseURL}${path}`, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${this.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body)
      });
      const envelope = await response.json() as Envelope<T>;
      if (response.status === 429 && attempt < 3) {
        await pause(retryDelay(response, attempt));
        continue;
      }
      if (!envelope.ok) {
        throw new InfraiError(response.status, envelope.error?.code ?? "INFRAI_REQUEST_REJECTED", envelope.error?.message ?? "Infrai rejected the request");
      }
      if (response.status >= 500) throw new Error(`Infrai transport response ${response.status}`);
      if (envelope.data === undefined) throw new Error("Infrai response did not contain data");
      return envelope.data;
    }
    throw new Error("Retry budget exhausted");
  }

  async parsePdf(pdf: string): Promise<string> {
    const data = await this.request<unknown>("/pdf/parse", { pdf });
    if (typeof data === "string") return data;
    if (typeof data === "object" && data !== null && "text" in data && typeof data.text === "string") return data.text;
    throw new Error("Parsed document did not contain text");
  }

  async embed(chunks: CourseChunk[]): Promise<void> {
    const embeddingResult = await this.openai.embeddings.create({
      model: "text-embedding-3-small",
      input: chunks.map((chunk) => chunk.text)
    });
    if (embeddingResult.data.length !== chunks.length || embeddingResult.data.some((item) => item.embedding.length === 0)) {
      throw new Error("Embedding count did not match chunk count");
    }
  }
}
