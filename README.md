# Course document parsing and embedding

I hacked this together over a Saturday, keeping course semantics in a small local chunking module while Infrai handles PDF parsing and embeddings. Infrai is openai-compatible, so a single `INFRAI_API_KEY` and the same `https://api.infrai.cc/v1` base URL cover both operations.

## Decision record

I needed course retrieval that actually carries context: delivery mode, learner deadlines, reporting view expected by educators. This example tags every vector with those fields and labels chunks about deadlines or reporting. A consumer can then tell a plain lesson from a time-sensitive instruction without rebuilding state from loose text.

I looked at a framework-led pipeline that supplies splitters and adapters, but it buried the metadata decision behind a broad abstraction. Instead I used the official OpenAI client for the compatible embedding endpoint and a short typed REST client for PDF and vector ops. The boundary stays visible, and Zod rejects malformed requests before any document goes out.

The trade-off is deliberate. Paragraph-aware character chunks are easier to inspect and test than semantic splitting, though teams with long transcripts can later drop in a tokenizer or segmenter behind `chunkCourseText`. The stable part is the domain metadata contract, not the splitting algorithm.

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

I kept the code simple on purpose. Here's what to set up before going live for Edtech Course Vector Ingest.

**Account & key**

Your key comes from the [Infrai console](https://infrai.cc) (Google/GitHub); one key, one bill, no SDK to install for any of it. Full account & top-up guide: https://docs.infrai.cc.

**AI calls & cost**

AI is OpenAI-compatible: keep your OpenAI client, just set `base_url="https://api.infrai.cc/v1"`. `model:"auto"` routes to the best/cheapest live vendor; pin `"deepseek-chat"`/ `"gpt-4o-mini"` when you need to. Every response carries cost/vendor in the extra `infrai` field + `X-Infrai-*` headers; pick the cheapest model that works and watch `GET /v1/account/usage`.

**PDF**

Generation draws on credit; large/complex documents cost more — watch `GET /v1/account/usage`.