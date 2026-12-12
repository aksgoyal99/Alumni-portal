import { STREAMS, LAST_CLASS, OCCUPATIONS, passingYears } from '../lib/schools'

// Shared alumni detail fields for registration and profile editing.
export default function ProfileFields({ values, onChange }) {
  const set = (k) => (e) => onChange({ ...values, [k]: e.target.value })
  const years = passingYears()
  const futureYears = Array.from({ length: 6 }, (_, i) => years[0] + 6 - i).concat(years)
  const working = values.occupation === 'Working' || values.occupation === 'Own business'
  return (
    <>
      <label>Full name *
        <input required value={values.full_name} onChange={set('full_name')} autoComplete="name" />
      </label>
      <div className="two">
        <label>Year you passed out *
          <select required value={values.passing_year} onChange={set('passing_year')}>
            <option value="">Select year</option>
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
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
          <input type="tel" value={values.phone} onChange={set('phone')} autoComplete="tel" placeholder="10-digit mobile" />
        </label>
      </div>
      <div className="two">
        <label>Current city
          <input value={values.current_city} onChange={set('current_city')} />
        </label>
        <label>Country
          <input value={values.country} onChange={set('country')} />
        </label>
      </div>
      <label>What are you doing now?
        <select value={values.occupation} onChange={set('occupation')}>
          <option value="">Select</option>
          {OCCUPATIONS.map((c) => <option key={c}>{c}</option>)}
        </select>
      </label>

      <h3>College</h3>
      <label>Graduation college / university
        <input value={values.ug_college} onChange={set('ug_college')} placeholder="e.g. NIT Rourkela" />
      </label>
      <div className="two">
        <label>Course
          <input value={values.ug_course} onChange={set('ug_course')} placeholder="e.g. B.Tech, B.Com" />
        </label>
        <label>Year of completion
          <select value={values.ug_end_year} onChange={set('ug_end_year')}>
            <option value="">Select</option>
            {futureYears.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </label>
      </div>
      <label>Post-graduation college (if any)
        <input value={values.pg_college} onChange={set('pg_college')} />
      </label>
      <div className="two">
        <label>PG course
          <input value={values.pg_course} onChange={set('pg_course')} placeholder="e.g. MBA, M.Sc" />
        </label>
        <label>PG year of completion
          <select value={values.pg_end_year} onChange={set('pg_end_year')}>
            <option value="">Select</option>
            {futureYears.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </label>
      </div>

      {working && (
        <>
          <h3>Work</h3>
          <div className="two">
            <label>Company
              <input value={values.company} onChange={set('company')} />
            </label>
            <label>Designation
              <input value={values.designation} onChange={set('designation')} />
            </label>
          </div>
          <label>Industry
            <input value={values.industry} onChange={set('industry')} placeholder="e.g. IT, Banking, Healthcare" />
          </label>
        </>
      )}

      <h3>More about you</h3>
      <label>Skills
        <input value={values.skills} onChange={set('skills')} placeholder="e.g. Data analysis, Public speaking" />
      </label>
      <label>LinkedIn profile link
        <input type="url" value={values.linkedin_url} onChange={set('linkedin_url')} placeholder="https://linkedin.com/in/…" />
      </label>
      <label>Instagram profile link
        <input type="url" value={values.instagram_url} onChange={set('instagram_url')} placeholder="https://instagram.com/…" />
      </label>
    </>
  )
}

export const EMPTY_PROFILE = {
  full_name: '', passing_year: '', last_class: '', stream: '', phone: '',
  current_city: '', country: 'India', occupation: '',
  ug_college: '', ug_course: '', ug_end_year: '', pg_college: '', pg_course: '', pg_end_year: '',
  company: '', designation: '', industry: '', skills: '', linkedin_url: '', instagram_url: '',
}

export const NUMBER_FIELDS = ['passing_year', 'ug_end_year', 'pg_end_year']

// Rows for showing a record read-only.
export function detailRows(r) {
  const edu = (college, course, year) => [course, college, year && `(${year})`].filter(Boolean).join(', ')
  return [
    ['Passed out', r.passing_year],
    ['Last class', r.last_class],
    ['Stream', r.stream],
    ['Mobile', r.phone && `${r.phone_country_code ? '+' + r.phone_country_code + ' ' : ''}${r.phone}`],
    ['City', [r.current_city, r.country].filter(Boolean).join(', ')],
    ['Doing now', r.occupation],
    ['Graduation', edu(r.ug_college, r.ug_course, r.ug_end_year)],
    ['Post-graduation', edu(r.pg_college, r.pg_course, r.pg_end_year)],
    ['Work', [r.designation, r.company].filter(Boolean).join(' at ')],
    ['Industry', [r.industry, r.functional_area].filter(Boolean).join(' · ')],
    ['Skills', r.skills],
  ]
}
