import { styleFor } from '../lib/schools'

export default function SchoolBadge({ slug, size = 48 }) {
  const s = styleFor(slug)
  return (
    <span className="school-badge" style={{ background: s.accent, width: size, height: size, fontSize: size * 0.36 }}>
      {s.initials}
    </span>
  )
}
