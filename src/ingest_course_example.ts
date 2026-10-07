import { readFile } from "node:fs/promises";

const pdfPath = process.argv[2];
if (!pdfPath) throw new Error("Pass a course PDF path as the first argument");

const pdf = (await readFile(pdfPath)).toString("base64");
const response = await fetch("http://localhost:3000/course-materials/ingest", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    courseId: "intro-to-ml",
    pdf,
    delivery: "cohort",
    learnerDeadlines: ["Module 1 assignment: 2026-09-18"],
    educatorReporting: "progress"
  })
});
const result = await response.json();
if (!response.ok) throw new Error(JSON.stringify(result));
console.log(result);
