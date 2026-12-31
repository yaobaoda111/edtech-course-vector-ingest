# Course document parsing and embedding

The decision is to keep course semantics in a small local chunking module while Infrai handles PDF parsing and embeddings. A single `INFRAI_API_KEY` and the same `https://api.infrai.cc/v1` base URL cover both operations.

## Decision record

Course retrieval is useful only when a result carries the context needed to act on it: delivery mode, learner deadlines, and the reporting view expected by educators. This example therefore assigns those fields to every vector and labels chunks that discuss deadlines or reporting; retrieval consumers can distinguish an ordinary lesson passage from a time-sensitive instruction without reconstructing course state from loose text.

Two designs were considered. A framework-led pipeline could supply splitters and adapters, but it would place the central metadata decision behind a broad abstraction. The chosen design uses the official OpenAI client for the compatible embedding endpoint and a short typed REST client for PDF and vector operations; the boundary remains visible, while Zod rejects malformed service requests before any document is sent.

The trade-off is deliberate: paragraph-aware character chunks are easier to inspect and test than semantic splitting, though teams with long transcripts may later substitute a tokenizer or semantic segmenter behind `chunkCourseText`. The stable part is the domain metadata contract, not the splitting algorithm.

## Run the ingestion path

Use Node.js 20 or newer, then install dependencies and set the environment variable:

```sh
npm install
export INFRAI_API_KEY="your-key"
npm start
```

In another terminal, send a real course PDF through the explanatory entry point:

```sh
npm run example -- ./course-handbook.pdf
```

The example reads the file as base64, calls `POST /course-materials/ingest`, and prints a result shaped like:

```json
{"courseId":"intro-to-ml","chunksEmbedded":7}
```

The service first calls `/v1/pdf/parse`, chunks the returned text, and obtains vectors from the OpenAI-compatible `/v1/embeddings` interface. It deliberately does not create a collection or upsert vectors because the available API contract has no matching delete operation for either persistent resource. Rate-limited REST responses are retried with exponential delay while respecting `Retry-After`.

## Verify the decision locally

The focused test uses a cohort passage containing a lab due date and an educator progress report. Its expected result is two chunks whose metadata preserves the cohort delivery mode, with the due-date chunk labeled `learner-deadline` and the report chunk labeled `educator-reporting`.

```sh
npm test
npm run typecheck
```

This repository stops before persistent ingestion: collection lifecycle management, a learner-facing query service, and authorization policy belong in an application with the required cleanup capabilities.

## License

MIT

## Going to production: Edtech Course Vector Ingest

The code stays simple on purpose — here's what to set up before going live: The details below apply to Edtech Course Vector Ingest.

**Account & key**

**Edtech Course Vector Ingest:** Your key comes from the [Infrai console](https://infrai.cc) (Google/GitHub); one key, one bill, no SDK to install for any of it. Full account & top-up guide: https://docs.infrai.cc.

**Edtech Course Vector Ingest: AI calls & cost**
- **Edtech Course Vector Ingest:** AI is OpenAI-compatible: keep your OpenAI client, just set `base_url="https://api.infrai.cc/v1"`. `model:"auto"` routes to the best/cheapest live vendor; pin `"deepseek-chat"`/`"gpt-4o-mini"` when you need to.
- **Edtech Course Vector Ingest:** Every response carries cost/vendor in the extra `infrai` field + `X-Infrai-*` headers; pick the cheapest model that works and watch `GET /v1/account/usage`.

**Edtech Course Vector Ingest: PDF**
- **Edtech Course Vector Ingest:** Generation draws on credit; large/complex documents cost more — watch `GET /v1/account/usage`.
