import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { uploadPhoto } from '../lib/util'
import { useAuth } from '../lib/auth.jsx'
import { Avatar, Msg } from './ui.jsx'

// Photo, personal details and privacy choices on "My profile".
export default function ProfileExtras({ record, onSaved }) {
  const { user, refresh } = useAuth()
  const [f, setF] = useState({
    gender: record.gender || '', date_of_birth: record.date_of_birth || '', bio: record.bio || '',
    open_to_mentor: record.open_to_mentor, show_in_directory: record.show_in_directory,
    show_email: record.show_email, show_phone: record.show_phone,
  })
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)

  async function save(patch) {
    const { data, error } = await supabase.from('alumni').update(patch).eq('id', record.id).select().single()
    if (error) { setMsg({ type: 'error', text: error.message }); return false }
    onSaved(data); refresh(); setMsg({ type: 'ok', text: 'Saved.' }); return true
  }
  async function photo(e) {
    const file = e.target.files[0]
    if (!file) return
    setBusy(true); setMsg(null)
    try { await save({ photo_url: await uploadPhoto(file, user.id, 'profile') }) } catch (err) { setMsg({ type: 'error', text: err.message }) }
    setBusy(false)
  }
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })

  return (
    <form className="form extras" onSubmit={(e) => { e.preventDefault(); save({ ...f, gender: f.gender || null, date_of_birth: f.date_of_birth || null, bio: f.bio.trim() || null }) }}>
      <h3>Photo and a bit about you</h3>
      <div className="photo-row">
        <Avatar name={record.full_name} url={record.photo_url} size={72} />
        <label className="btn ghost small upload">{busy ? 'Uploading…' : record.photo_url ? 'Change photo' : 'Add photo'}
          <input type="file" accept="image/*" hidden onChange={photo} disabled={busy} />
        </label>
      </div>
      <div className="two">
        <label>Gender
          <select value={f.gender} onChange={set('gender')}><option value="">Prefer not to say</option><option>Female</option><option>Male</option><option>Other</option></select>
        </label>
        <label>Birthday
          <input type="date" value={f.date_of_birth} onChange={set('date_of_birth')} />
        </label>
      </div>
      <label>Short bio
        <textarea rows={3} maxLength={600} value={f.bio} onChange={set('bio')} placeholder="What you do, what you're proud of, how you can help juniors" />
      </label>
      <h3>Privacy</h3>
      <label className="check"><input type="checkbox" checked={f.show_in_directory} onChange={set('show_in_directory')} /> Show me in the alumni directory</label>
      <label className="check"><input type="checkbox" checked={f.show_email} onChange={set('show_email')} /> Let other alumni see my email</label>
      <label className="check"><input type="checkbox" checked={f.show_phone} onChange={set('show_phone')} /> Let other alumni see my mobile number</label>
      <label className="check"><input type="checkbox" checked={f.open_to_mentor} onChange={set('open_to_mentor')} /> I'm happy to guide current students and juniors</label>
      <Msg msg={msg} />
      <button className="btn">Save</button>
    </form>
  )
}
