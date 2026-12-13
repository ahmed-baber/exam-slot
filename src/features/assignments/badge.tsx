import { cn } from "@/components/ui";
import { MAX_COURSES, MIN_COURSES } from "./rules";

/** "Assignment incomplete" below 4 courses (PDF 4.4). */
export function AssignmentBadge({ count }: { count: number }) {
  const complete = count >= MIN_COURSES && count <= MAX_COURSES;
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2 py-0.5 text-xs font-medium",
        complete ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800",
      )}
    >
      {complete ? "Complete" : "Assignment incomplete"}
    </span>
  );
}
