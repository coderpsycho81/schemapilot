import { EditorPage } from "@/features/editor/editor-page";

export default async function Page({ params }: PageProps<"/editor/[projectId]">) {
  const { projectId } = await params;
  return <EditorPage projectId={projectId} />;
}
