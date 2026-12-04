/**
 * Custom marks for the games hub. Both are single-colour so the cards can
 * tint them with `text-*` utilities, matching the platform icons used on the
 * landing page.
 */

/**
 * Chess knight silhouette. The eye is a second subpath and the whole mark is
 * filled with `evenodd`, so it reads as a cut-out rather than a dot.
 */
export function ChessIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      fillRule="evenodd"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      <path d="M19 22H5v-2h14v2ZM13 2c-1.5 0-2.8.8-3.6 2.1L5.8 9.7A5.9 5.9 0 0 0 5 12.3V17h2v-4.7c0-.5.2-1 .5-1.4L9.5 8H13V6h-2.5l.8-1.2C11.7 4.3 12.3 4 13 4V2Zm-.5 5.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Z" />
    </svg>
  );
}

/**
 * Crosscut — a crosshair with a broken diagonal cut through it. The reticle
 * reads as a shooter, and the cut is the game's namesake.
 */
export function CrosscutIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      <circle cx="12" cy="12" r="7" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
      <path d="M12 2.75v3.1M12 18.15v3.1M2.75 12h3.1M18.15 12h3.1" />
      <path d="m18.4 5.6-4 4M9.6 14.4l-4 4" />
    </svg>
  );
}
