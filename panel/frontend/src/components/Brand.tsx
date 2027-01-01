/** The openKeel mark: a K whose stem is a server, with a site and an app branching off it. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path fillRule="evenodd" d="M4.5 2.5h2.6a1.7 1.7 0 0 1 1.7 1.7v15.6a1.7 1.7 0 0 1-1.7 1.7H4.5a1.7 1.7 0 0 1-1.7-1.7V4.2a1.7 1.7 0 0 1 1.7-1.7zM4.65 6.2a1.15 1.15 0 1 0 2.3 0 1.15 1.15 0 1 0-2.3 0zM4.65 10a1.15 1.15 0 1 0 2.3 0 1.15 1.15 0 1 0-2.3 0z" />
      <path stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" d="M11.4 10.6 15.9 3.3h4.9l-4.5 7.3zM11.4 13.4h4.9l4.5 7.3h-4.9z" />
    </svg>
  );
}

/** The product name in its two tones. A white-labelled panel shows its own name instead. */
export function BrandName() {
  return (
    <>
      <span className="text-dark-50">open</span>
      <span className="text-rust-400">Keel</span>
    </>
  );
}
