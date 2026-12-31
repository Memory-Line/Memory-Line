import { prisma } from "@/lib/prisma";
import { open } from "@/lib/care";
import { trainingStatus } from "@/lib/training";

// Everyone on the team against every course, using each person's latest date for each course.
export async function trainingMatrix(careHomeId: string) {
  const [members, courses] = await Promise.all([
    prisma.careMember.findMany({ where: { careHomeId, status: "active" }, orderBy: { joinedAt: "asc" } }),
    prisma.careCourse.findMany({ where: { careHomeId, removedAt: null }, orderBy: { createdAt: "asc" }, include: { attendances: { orderBy: { attendedAt: "desc" } } } }),
  ]);
  const people = members.map((m) => ({
    id: m.id,
    userId: m.userId,
    name: open(m.name),
    cells: courses.map((c) => {
      const last = c.attendances.find((a) => a.memberId === m.id) ?? null;
      return { courseId: c.id, attendanceId: last?.id ?? null, remindedAt: last?.remindedAt ?? null, attendedAt: last?.attendedAt ?? null, ...trainingStatus(last?.attendedAt ?? null, c.renewMonths) };
    }),
  }));
  const due = people.reduce((n, p) => n + p.cells.filter((c) => c.status === "amber" || c.status === "red").length, 0);
  return { people, courses: courses.map((c) => ({ id: c.id, title: c.title, renewMonths: c.renewMonths })), due };
}
