# Alumni portal

One alumni portal for Riverdale World School Mahasamund, Riverdale World School Gondia, Delhi Public School Sambalpur and Delhi Public School Chhindwara.

- `/` lists all four schools.
- `/<school-slug>` is each school's own page, for linking from that school's website:
  `/riverdale-mahasamund`, `/riverdale-gondia`, `/dps-sambalpur`, `/dps-chhindwara`.
- `/<school-slug>/register` alumni registration. New registrations wait for approval.
- `/me` an alumnus sees their status and edits their details.
- `/admin` school admins approve or reject registrations for their own school; the group admin sees all four and manages admins.
- `/admin/create-account` staff create a login; the group admin then grants them a school.

## Stack
React (Vite) on Netlify, Supabase for login and database (project `alumni-portal`).
Access is enforced in the database with row-level security: see `supabase/migrations/`.

## Local setup
```
cp .env.example .env   # fill in the publishable key
npm install
npm run dev
```
On Netlify set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` as environment variables.
