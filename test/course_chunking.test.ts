import assert from "node:assert/strict";
import test from "node:test";
import { chunkCourseText } from "../src/course_chunking.ts";

test("keeps learner deadlines and educator reporting visible in chunk metadata", () => {
  const chunks = chunkCourseText(
    "Module one introduces classification. Submit the lab by 18 September.\n\nEducators review progress reports after grading the assessment.",
    {
      courseId: "ml-101",
      delivery: "cohort",
      learnerDeadlines: ["Lab: 18 September"],
      educatorReporting: "progress"
    },
    100
  );

  assert.ok(chunks.some((chunk) => chunk.metadata.concerns.includes("learner-deadline")));
  assert.ok(chunks.some((chunk) => chunk.metadata.concerns.includes("educator-reporting")));
  assert.ok(chunks.every((chunk) => chunk.metadata.delivery === "cohort"));
  assert.deepEqual(chunks.map((chunk) => chunk.id), ["ml-101-1", "ml-101-2"]);
});
