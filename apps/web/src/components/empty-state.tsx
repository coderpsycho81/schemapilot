export function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className="max-w-xs px-3 py-1">
      <p className="text-[13px] font-medium">{title}</p>
      <p className="mt-1 text-[13px] leading-relaxed text-pretty text-muted-foreground">{description}</p>
    </div>
  );
}
