export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden className={className}>
      <path d="M6 6h6a4 4 0 0 1 0 8H9a4 4 0 0 0-4 4" className="stroke-route" strokeWidth="2" />
      <rect x="2" y="3" width="6" height="6" rx="1.5" className="fill-key" />
      <rect x="2" y="16" width="6" height="6" rx="1.5" className="fill-primary" />
      <circle cx="19" cy="10" r="3" className="stroke-primary" strokeWidth="2" />
    </svg>
  );
}
