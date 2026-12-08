// The StreetCase mark: a signal-red disc crossed by crosswalk stripes (cut out, so it has no background).
export function LogoMark({ size = 28, title }: { size?: number; title?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role={title ? "img" : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
      <defs>
        <mask id="sc-stripes">
          <rect width="64" height="64" fill="#fff" />
          <rect x="12" y="0" width="6" height="64" fill="#000" />
          <rect x="23.5" y="0" width="6" height="64" fill="#000" />
          <rect x="35" y="0" width="6" height="64" fill="#000" />
          <rect x="46.5" y="0" width="6" height="64" fill="#000" />
        </mask>
      </defs>
      <circle cx="32" cy="32" r="32" fill="#d7261e" mask="url(#sc-stripes)" />
    </svg>
  );
}
