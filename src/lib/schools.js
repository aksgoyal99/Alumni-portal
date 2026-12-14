// Display details per school. The list of schools itself lives in the database.
export const SCHOOL_STYLE = {
  'riverdale-mahasamund': { accent: '#1f6f5c', initials: 'RM' },
  'riverdale-gondia': { accent: '#2a5ea8', initials: 'RG' },
  'dps-sambalpur': { accent: '#8a3b2e', initials: 'DS' },
  'dps-chhindwara': { accent: '#6b4aa0', initials: 'DC' },
}

export const styleFor = (slug) => SCHOOL_STYLE[slug] || { accent: '#334155', initials: '•' }

export const STREAMS = ['Science', 'Commerce', 'Arts / Humanities', 'Not applicable']
export const LAST_CLASS = ['Class 12', 'Class 11', 'Class 10', 'Class 9 or below']
export const OCCUPATIONS = ['Studying', 'Working', 'Own business', 'Preparing for exams', 'Other']

export function passingYears() {
  const now = new Date().getFullYear()
  const years = []
  for (let y = now; y >= 1970; y--) years.push(y)
  return years
}
