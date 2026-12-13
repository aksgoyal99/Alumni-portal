"""Turn a Univariety alumni export (.xlsx, already decrypted) into SQL that loads
the people as approved alumni of one school.

    python3 scripts/import_univariety.py export.xlsx dps-sambalpur out.sql

The output contains personal data: write it outside the repository and delete it after use.
Re-running is safe: rows already loaded (same Univariety id) are skipped.
"""
import re
import sys
from datetime import date

import openpyxl

CLASS_MAP = {'12': 'Class 12', '11': 'Class 11', '10': 'Class 10'}


def clean(v):
    if v is None:
        return None
    v = str(v).strip()
    return None if v in ('', '\\N', 'None', 'null', 'NULL') else v


def year(v):
    v = clean(v)
    return int(v) if v and re.fullmatch(r'\d{4}', v) else None


def sheet(wb, name):
    rows = list(wb[name].iter_rows(values_only=True))
    return {clean(r[0]): r for r in rows[1:] if clean(r[0])}


def q(v):
    if v is None:
        return 'null'
    if isinstance(v, int):
        return str(v)
    return "'" + str(v).replace("'", "''") + "'"


def main(path, slug, out):
    wb = openpyxl.load_workbook(path, read_only=True)
    basic = sheet(wb, 'Basic Details')
    contact = sheet(wb, 'Contact Details')
    loc = sheet(wb, 'Location Details')
    ug = sheet(wb, 'UG Details')
    pg = sheet(wb, 'PG Details')
    work = sheet(wb, 'Work Details')
    skills = sheet(wb, 'Skills')
    social = sheet(wb, 'Social Links')

    cols = ['school_id', 'full_name', 'email', 'phone_country_code', 'phone', 'passing_year', 'last_class',
            'country', 'current_city', 'occupation', 'ug_college', 'ug_course', 'ug_start_year', 'ug_end_year',
            'pg_college', 'pg_course', 'pg_start_year', 'pg_end_year', 'company', 'designation', 'industry',
            'functional_area', 'skills', 'linkedin_url', 'instagram_url', 'twitter_url',
            'source', 'source_ref', 'status']
    values = []
    this_year = date.today().year
    for sid, b in basic.items():
        c, l, u, p, w, s, so = (d.get(sid) for d in (contact, loc, ug, pg, work, skills, social))
        m = re.search(r'(\d+)', clean(b[2]) or '')
        cls = CLASS_MAP.get(m.group(1), 'Class 9 or below') if m else None
        links = re.split(r'[\s,]+', clean(so[2]) or '') if so else []
        pick = lambda dom: next((x for x in links if dom in x.lower()), None)
        skill = ', '.join(x for x in (clean(s[1]), clean(s[2])) if x) if s else None
        ug_end = year(u[3]) if u else None
        occupation = 'Working' if w else ('Studying' if ug_end and ug_end >= this_year else None)
        row = {
            'full_name': clean(b[1]), 'email': (clean(c[1]) or '').lower() or None if c else None,
            'phone_country_code': clean(c[2]) if c else None, 'phone': clean(c[3]) if c else None,
            'passing_year': year(b[4]), 'last_class': cls,
            'country': clean(l[1]) if l else None, 'current_city': clean(l[2]) if l else None,
            'occupation': occupation,
            'ug_college': clean(u[1]) if u else None, 'ug_course': clean(u[4]) if u else None,
            'ug_start_year': year(u[2]) if u else None, 'ug_end_year': ug_end,
            'pg_college': clean(p[1]) if p else None, 'pg_course': clean(p[4]) if p else None,
            'pg_start_year': year(p[2]) if p else None, 'pg_end_year': year(p[3]) if p else None,
            'company': clean(w[1]) if w else None, 'designation': clean(w[2]) if w else None,
            'industry': clean(w[3]) if w else None, 'functional_area': clean(w[4]) if w else None,
            'skills': skill, 'linkedin_url': pick('linkedin'), 'instagram_url': pick('instagram'),
            'twitter_url': pick('twitter') or pick('x.com'),
            'source': 'import', 'source_ref': 'univariety:' + sid, 'status': 'approved',
        }
        values.append('(' + ','.join(q(row[k]) for k in cols[1:]) + ')')

    with open(out, 'w') as f:
        f.write('insert into public.alumni (%s)\n' % ', '.join(cols))
        f.write('select s.id, ' + ', '.join('v.status::public.alumni_status' if k == 'status' else 'v.' + k for k in cols[1:]) + ' from public.schools s, (values\n')
        f.write(',\n'.join(values))
        f.write('\n) v(%s)\nwhere s.slug = %s\n' % (', '.join(cols[1:]), q(slug)))
        f.write('on conflict (source, source_ref) do nothing;\n')
    print(f'{len(values)} alumni written to {out}')


if __name__ == '__main__':
    main(*sys.argv[1:4])
