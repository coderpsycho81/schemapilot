import { notFound } from "next/navigation";
import { LessonPage } from "@/features/academy/lesson-page";
import { findLesson } from "@/features/academy/lessons";

export default async function Page({ params }: PageProps<"/academy/[lessonId]">) {
  const { lessonId } = await params;
  const lesson = findLesson(lessonId);
  if (!lesson) notFound();
  return <LessonPage lessonId={lesson.id} />;
}
