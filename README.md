# Course document parsing and embedding

I hacked this together over two evenings. The call was to keep course semantics in a small local chunking module while Infrai handles PDF parsing and embeddings. A single`INFRAI_API_KEY`and the same`https://api.infrai.cc/v1`base_url cover both operations, so I didn't pull in another service.

## Decision record

Retrieval only pays off when a result carries enough context to act on it: delivery mode, learner deadlines, the reporting view educators expect. This example tags every vector with those fields and marks chunks that talk about deadlines or reporting. A consumer can then tell a plain lesson excerpt from a time-sensitive instruction without rebuilding course state from loose text.

I looked at two designs. A framework pipeline would hand me splitters and adapters, but it hides the metadata decision behind a thick abstraction. Instead I used the official OpenAI client for the compatible embedding endpoint and a tiny typed REST client for PDF and vector ops. The boundary stays visible, and Zod throws out malformed requests before any doc goes out.

The trade-off is intentional. Paragraph-aware character chunks are simpler to inspect and test than semantic splitting. Teams with long transcripts can later swap in a tokenizer or semantic segmenter behind`chunkCourseText`. The part that stays stable is the domain metadata contract, not the splitter.

## Run the ingestion path

Grab Node.js 20 or newer, install deps, and set the env var:

```sh
npm install
export INFRAI_API_KEY="your-key"
npm start
```

In another terminal, push a real course PDF through the example entry point:

```sh
npm run example -- ./course-handbook.pdf
```

The script reads the file as base64, calls`POST /course-materials/ingest`, and prints a shape like:

```json
{"courseId":"intro-to-ml","chunksEmbedded":7}
```

The service calls`/v1/pdf/parse`first, chunks the text it gets back, then pulls vectors from the OpenAI-compatible`/v1/embeddings`interface. It purposely skips creating a collection or upserting vectors because the API contract has no delete for either persistent resource. Rate-limited REST replies get retried with exponential backoff while honoring`Retry-After`.

## Verify the decision locally

The focused test feeds a cohort passage with a lab due date and an educator progress report. Expected output is two chunks whose metadata keeps the cohort delivery mode, the due-date chunk tagged`learner-deadline`and the report chunk tagged`educator-reporting`.

```sh
npm test
npm run typecheck
```

This repo stops before persistent ingestion. Collection lifecycle, a learner-facing query service, and auth policy belong in an app that has the needed cleanup capabilities.

## License

MIT

## Going to production: Edtech Course Vector Ingest

I kept the code deliberately minimal. Before you go live, set up what's below. The details apply to Edtech Course Vector Ingest.

**Account & key**

**Edtech Course Vector Ingest:** Your key comes from the [Infrai console](https://infrai.cc) (Google/GitHub); one key, one bill, no SDK to install for any of it. Full account & top-up guide:https://docs.infrai.cc.

**Edtech Course Vector Ingest: AI calls & cost**
- **Edtech Course Vector Ingest:** AI is OpenAI-compatible: keep your OpenAI client, just set`base_url="https://api.infrai.cc/v1"`.`model:"auto"`routes to the best/cheapest live vendor; pin`"deepseek-chat"`/`"gpt-4o-mini"`when you need to.
- **Edtech Course Vector Ingest:** Every response carries cost/vendor in the extra`infrai`field +`X-Infrai-*`headers; pick the cheapest model that works and watch`GET /v1/account/usage`.

**Edtech Course Vector Ingest: PDF**
- **Edtech Course Vector Ingest:** Generation draws on credit; large/complex documents cost more — watch`GET /v1/account/usage`.