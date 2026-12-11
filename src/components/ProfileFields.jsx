import { STREAMS, LAST_CLASS, OCCUPATIONS, passingYears } from '../lib/schools'

// Shared alumni detail fields for registration and profile editing.
export default function ProfileFields({ values, onChange }) {
  const set = (k) => (e) => onChange({ ...values, [k]: e.target.value })
  return (
    <>
      <label>Full name *
        <input required value={values.full_name} onChange={set('full_name')} autoComplete="name" />
      </label>
      <div className="two">
        <label>Year you passed out *
          <select required value={values.passing_year} onChange={set('passing_year')}>
            <option value="">Select year</option>
            {passingYears().map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </label>
        <label>Last class at school
          <select value={values.last_class} onChange={set('last_class')}>
            <option value="">Select</option>
            {LAST_CLASS.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
      </div>
      <div className="two">
        <label>Stream
          <select value={values.stream} onChange={set('stream')}>
            <option value="">Select</option>
            {STREAMS.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        <label>Mobile number
          <input type="tel" value={values.phone} onChange={set('phone')} autoComplete="tel" placeholder="+91" />
        </label>
      </div>
      <div className="two">
        <label>Current city
          <input value={values.current_city} onChange={set('current_city')} />
        </label>
        <label>What are you doing now?
          <select value={values.occupation} onChange={set('occupation')}>
            <option value="">Select</option>
            {OCCUPATIONS.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
      </div>
      <label>College or company
        <input value={values.organisation} onChange={set('organisation')} placeholder="e.g. NIT Raipur, Infosys" />
      </label>
      <label>Highest qualification / course
        <input value={values.higher_education} onChange={set('higher_education')} placeholder="e.g. B.Tech Computer Science" />
      </label>
      <label>LinkedIn profile link
        <input type="url" value={values.linkedin_url} onChange={set('linkedin_url')} placeholder="https://linkedin.com/in/…" />
      </label>
    </>
  )
}

export const EMPTY_PROFILE = {
  full_name: '', passing_year: '', last_class: '', stream: '', phone: '',
  current_city: '', occupation: '', organisation: '', higher_education: '', linkedin_url: '',
}
