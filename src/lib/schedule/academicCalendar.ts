import { yearSchedule2027 } from "./2027/yearSchedule";
import { yearSchedule2026 } from "./2026/yearSchedule";
import { yearSchedule2025 } from "./2025/yearSchedule";

type SemesterCalendar = {
  semesterStart: string;
  semesterEnd: string;
  excludedDates: { date: string; name: string; type: string }[];
};

export const academicCalendar: Record<string, SemesterCalendar | undefined> = {
  ...yearSchedule2027,
  ...yearSchedule2026,
  ...yearSchedule2025,
};
