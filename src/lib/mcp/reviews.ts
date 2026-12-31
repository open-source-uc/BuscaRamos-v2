import { getCloudflareContext } from "@opennextjs/cloudflare";

import { getReviewContent } from "@/lib/reviews";
import type { CourseReview } from "@/types/types";

const MAX_COMMENT_LENGTH = 4_000;

// Sin user_id a propósito: este endpoint es público y las reseñas son anónimas.
type PublicReviewRow = Pick<
  CourseReview,
  | "id"
  | "like_dislike"
  | "workload_vote"
  | "attendance_type"
  | "weekly_hours"
  | "year_taken"
  | "semester_taken"
  | "comment_path"
  | "created_at"
  | "votes"
>;

const RATINGS = ["dislike", "like", "superlike"];
const WORKLOADS = ["low", "medium", "high"];
const ATTENDANCE = ["mandatory", "optional", "not required"];

/** Reseñas visibles de un curso, sin las reportadas (2) ni las ocultas (3). */
export async function getPublicCourseReviews(sigle: string, limit: number, offset: number) {
  const { results } = await getCloudflareContext()
    .env.DB.prepare(
      `
      SELECT
        id,
        like_dislike,
        workload_vote,
        attendance_type,
        weekly_hours,
        year_taken,
        semester_taken,
        comment_path,
        created_at,
        votes
      FROM course_reviews
      WHERE course_sigle = ? AND status NOT IN (2, 3)
      ORDER BY votes DESC, created_at DESC, id DESC
      LIMIT ? OFFSET ?
    `
    )
    .bind(sigle, limit + 1, offset)
    .all<PublicReviewRow>();

  const reviews = await Promise.all(
    results.slice(0, limit).map(async (row) => {
      const comment = await getReviewContent(row.comment_path);
      return {
        id: row.id,
        rating: RATINGS[row.like_dislike] ?? null,
        workload: WORKLOADS[row.workload_vote] ?? null,
        attendance: ATTENDANCE[row.attendance_type] ?? null,
        weekly_hours: row.weekly_hours,
        semester_taken: `${row.year_taken}-${row.semester_taken}`,
        helpful_votes: row.votes,
        created_at: row.created_at,
        student_comment: comment?.slice(0, MAX_COMMENT_LENGTH) ?? null,
        ...(comment && comment.length > MAX_COMMENT_LENGTH ? { comment_truncated: true } : {}),
      };
    })
  );

  return { reviews, hasMore: results.length > limit };
}
