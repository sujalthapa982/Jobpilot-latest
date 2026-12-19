"""Conservative, local extraction. Suggestions are not approved answers."""
import re
from datetime import date

MONTHS={m.lower():i for i,m in enumerate('January February March April May June July August September October November December'.split(),1)}
MONTHS.update({m[:3]:i for m,i in list(MONTHS.items())})
DATE=r'(?:[A-Za-z]{3,9}\s+20\d{2}|\d{1,2}/20\d{2})'

def month_index(raw):
    if re.fullmatch(r'present|current|now',raw,re.I):
        d=date.today(); return d.year*12+d.month-1
    m=re.fullmatch(r'([A-Za-z]+)\s+(20\d{2})|(\d{1,2})/(20\d{2})',raw)
    if not m: return None
    month=MONTHS.get(m[1].lower()) if m[1] else int(m[3]); year=int(m[2] or m[4])
    return year*12+month-1 if month and 1<=month<=12 else None

def resume_suggestions(text,sections):
    result={}
    def add(k,v,source):
        if v: result[k]={'value':str(v),'source':source,'status':'needs_review'}
    for key,pattern in {'City':r'(?im)^city\s*:\s*([^\n]+)','State':r'(?im)^state\s*:\s*([^\n]+)','Country':r'(?im)^country\s*:\s*([^\n]+)','Postal Code':r'(?im)^(?:postal code|pin code|zip code)\s*:\s*([^\n]+)','Current Employer':r'(?im)^current employer\s*:\s*([^\n]+)','Current Designation':r'(?im)^current (?:designation|title)\s*:\s*([^\n]+)'}.items():
        m=re.search(pattern,text)
        if m: add(key,m[1].strip(),m[0])
    intervals=set(); evidence=[]
    for line in sections.get('experience',[]):
        if re.search(r'\bintern(?:ship)?\b|part.time',line,re.I): continue
        for m in re.finditer(fr'({DATE})\s*(?:[-–—]|to)\s*({DATE}|present|current|now)',line,re.I):
            a,b=month_index(m[1]),month_index(m[2])
            if a is not None and b is not None and a<=b and b-a<600:
                intervals.update(range(a,b+1)); evidence.append(m[0])
    if intervals: add('Total Experience',round(len(intervals)/12,2),'Month ranges; verify employment type and dates: '+'; '.join(evidence))
    education=sections.get('education',[])
    for line in education:
        if re.search(r'\b(?:bachelor|master|b\.tech|m\.tech|bsc|msc|phd|b\.e\.|mba|bca|mca)\b',line,re.I): add('Highest Qualification',line,line); break
    return result
