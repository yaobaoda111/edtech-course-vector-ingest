import { createServer, type ServerResponse } from "node:http";
import { z } from "zod";
import { chunkCourseText } from "./course_chunking.ts";
import { InfraiCourseIndex, InfraiError } from "./infrai_course_index.ts";

export const ingestRequest = z.object({
  courseId: z.string().min(1).regex(/^[a-zA-Z0-9_-]+$/),
  pdf: z.string().min(1),
  delivery: z.enum(["self-paced", "cohort", "instructor-led"]),
  learnerDeadlines: z.array(z.string().min(1)),
  educatorReporting: z.enum(["completion", "progress", "assessment"])
});

type IngestRequest = z.infer<typeof ingestRequest>;
type IndexPort = Pick<InfraiCourseIndex, "parsePdf" | "embed">;

export async function ingestCourse(input: IngestRequest, index: IndexPort) {
  const text = await index.parsePdf(input.pdf);
  const chunks = chunkCourseText(text, {
    courseId: input.courseId,
    delivery: input.delivery,
    learnerDeadlines: input.learnerDeadlines,
    educatorReporting: input.educatorReporting
  });
  if (chunks.length === 0) throw new Error("The parsed course document was empty");
  await index.embed(chunks);
  return { courseId: input.courseId, chunksEmbedded: chunks.length };
}

function send(response: ServerResponse, status: number, value: object) {
  response.writeHead(status, { "Content-Type": "application/json" });
  response.end(JSON.stringify(value));
}

export function startCourseIngestService(index: IndexPort, port = 3000) {
  return createServer(async (request, response) => {
    if (request.method !== "POST" || request.url !== "/course-materials/ingest") {
      send(response, 404, { error: "Route not found" });
      return;
    }
    try {
      const parts: Buffer[] = [];
      for await (const part of request) parts.push(Buffer.from(part));
      const parsed = ingestRequest.safeParse(JSON.parse(Buffer.concat(parts).toString("utf8")));
      if (!parsed.success) {
        send(response, 400, { error: "Invalid request", details: parsed.error.flatten() });
        return;
      }
      send(response, 200, await ingestCourse(parsed.data, index));
    } catch (error) {
      if (error instanceof InfraiError && error.status >= 400 && error.status < 500) {
        send(response, error.status, { error: error.message, code: error.code });
        return;
      }
      send(response, 500, { error: error instanceof Error ? error.message : "Unexpected error" });
    }
  }).listen(port, () => console.log(`Course ingest service listening on http://localhost:${port}`));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const apiKey = process.env.INFRAI_API_KEY;
  if (!apiKey) throw new Error("Set INFRAI_API_KEY before starting the service");
  startCourseIngestService(new InfraiCourseIndex(apiKey), Number(process.env.PORT ?? 3000));
}
