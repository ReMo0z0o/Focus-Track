import { Link } from '@tanstack/react-router'

/** Timer-in-a-shield mark: an open ring with a "guarded" tick of progress. */
export function BrandMark({ size = 22 }: { size?: number }) {
  return (
    <svg
      className="brand-mark"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path d="M19.200 4.900H9.400a3.800 3.800 0 0 0-3.800 3.800v10.800M5.600 12.400h7.600" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="19" cy="12.400" r="2.100" fill="var(--accent)" />
    </svg>
  )
}

export function Brand({ to = '/' }: { to?: string }) {
  return (
    <Link to={to} className="brand" aria-label="FocusGuard home">
      <BrandMark />
      <span>FocusGuard</span>
    </Link>
  )
}
