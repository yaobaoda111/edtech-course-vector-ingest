export type CourseContext = {
  courseId: string;
  delivery: "self-paced" | "cohort" | "instructor-led";
  learnerDeadlines: string[];
  educatorReporting: "completion" | "progress" | "assessment";
};

export type CourseChunk = {
  id: string;
  text: string;
  metadata: CourseContext & {
    sequence: number;
    concerns: Array<"course-delivery" | "learner-deadline" | "educator-reporting">;
  };
};

const deadlineWords = /\b(due|deadline|submit|submission|by \d|closes?)\b/i;
const reportingWords = /\b(report|grade|score|completion|progress|assessment)\b/i;

export function chunkCourseText(text: string, context: CourseContext, maxCharacters = 900): CourseChunk[] {
  if (maxCharacters < 100) throw new Error("maxCharacters must be at least 100");
  const paragraphs = text.split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean);
  const groups: string[] = [];

  for (const paragraph of paragraphs) {
    const pieces = paragraph.match(new RegExp(`[\\s\\S]{1,${maxCharacters}}(?:\\s|$)`, "g")) ?? [paragraph];
    for (const piece of pieces) {
      const clean = piece.trim();
      const previous = groups.at(-1);
      if (previous && previous.length + clean.length + 2 <= maxCharacters) {
        groups[groups.length - 1] = `${previous}\n\n${clean}`;
      } else if (clean) {
        groups.push(clean);
      }
    }
  }

  return groups.map((chunk, sequence) => {
    const concerns: CourseChunk["metadata"]["concerns"] = ["course-delivery"];
    if (deadlineWords.test(chunk)) concerns.push("learner-deadline");
    if (reportingWords.test(chunk)) concerns.push("educator-reporting");
    return {
      id: `${context.courseId}-${sequence + 1}`,
      text: chunk,
      metadata: { ...context, sequence, concerns }
    };
  });
}
