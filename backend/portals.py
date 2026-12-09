"""Modular job-portal registry, URL metadata extractor, and India/USA connectors for JobPilot."""
from __future__ import annotations
import html
import json
import re
import urllib.error
import urllib.parse
import urllib.request
from typing import Any

INDIA_PORTALS: list[dict[str, Any]] = [
    {'id': 'hirist', 'name': 'Hirist', 'region': 'IN', 'domains': ['hirist.tech', 'hirist.com'], 'automation_mode': 'browser_adapter', 'notes': 'Full workflow: job details, Apply, Current/Expected CTC, Notice Period, screening questions, confirmation'},
    {'id': 'naukri', 'name': 'Naukri', 'region': 'IN', 'domains': ['naukri.com'], 'automation_mode': 'search_and_autofill', 'notes': 'Direct search link + extension Apply/questionnaire autofill & manual login pause'},
    {'id': 'linkedin', 'name': 'LinkedIn Jobs', 'region': 'IN', 'domains': ['linkedin.com'], 'automation_mode': 'search_and_autofill', 'notes': 'Direct search link + Easy Apply autofill & multi-step pause on sign-in'},
    {'id': 'indeed_in', 'name': 'Indeed', 'region': 'IN', 'domains': ['in.indeed.com', 'indeed.com'], 'automation_mode': 'search_and_autofill', 'notes': 'Direct search link + Indeed Apply autofill'},
    {'id': 'foundit', 'name': 'Foundit (Monster)', 'region': 'IN', 'domains': ['foundit.in', 'monsterindia.com'], 'automation_mode': 'search_and_autofill', 'notes': 'Direct search link + extension form autofill'},
    {'id': 'instahyre', 'name': 'Instahyre', 'region': 'IN', 'domains': ['instahyre.com'], 'automation_mode': 'search_and_autofill', 'notes': 'Direct search link + Apply/profile confirmation autofill'},
    {'id': 'cutshort', 'name': 'Cutshort', 'region': 'IN', 'domains': ['cutshort.io'], 'automation_mode': 'search_and_autofill', 'notes': 'Direct search link + screening/CTA autofill'},
    {'id': 'iimjobs', 'name': 'iimjobs', 'region': 'IN', 'domains': ['iimjobs.com'], 'automation_mode': 'search_and_autofill', 'notes': 'Direct search link + Hirist-family Apply/CTC autofill'},
    {'id': 'internshala', 'name': 'Internshala', 'region': 'IN', 'domains': ['internshala.com'], 'automation_mode': 'search_and_autofill', 'notes': 'Direct search link + assessment question AI draft/autofill'},
    {'id': 'wellfound', 'name': 'Wellfound', 'region': 'IN', 'domains': ['wellfound.com', 'angel.co'], 'automation_mode': 'search_and_autofill', 'notes': 'Direct search link + Apply modal & cover note autofill'},
    {'id': 'timesjobs', 'name': 'TimesJobs', 'region': 'IN', 'domains': ['timesjobs.com'], 'automation_mode': 'search_and_autofill', 'notes': 'Direct search link + extension form autofill'},
    {'id': 'shine', 'name': 'Shine', 'region': 'IN', 'domains': ['shine.com'], 'automation_mode': 'search_and_autofill', 'notes': 'Direct search link + extension form autofill'},
    {'id': 'freshersworld', 'name': 'Freshersworld', 'region': 'IN', 'domains': ['freshersworld.com'], 'automation_mode': 'search_and_autofill', 'notes': 'Direct search link + extension form autofill'},
    {'id': 'apna', 'name': 'Apna', 'region': 'IN', 'domains': ['apna.co'], 'automation_mode': 'search_and_autofill', 'notes': 'Direct search link + OTP-safe pause & form autofill'},
    {'id': 'unstop', 'name': 'Unstop', 'region': 'IN', 'domains': ['unstop.com', 'dare2compete.com'], 'automation_mode': 'search_and_autofill', 'notes': 'Direct search link + registration form autofill'},
]

USA_PORTALS: list[dict[str, Any]] = [
    {'id': 'insight_global', 'name': 'Insight Global', 'region': 'US', 'domains': ['jobs.insightglobal.com', 'insightglobal.com'], 'automation_mode': 'browser_adapter', 'notes': '3-step workflow: Contact info, Resume (PDF/DOC/DOCX), Privacy consent gate'},
    {'id': 'dice', 'name': 'Dice', 'region': 'US', 'domains': ['dice.com'], 'automation_mode': 'search_and_autofill', 'notes': 'Direct search link + Easy Apply & resume autofill'},
    {'id': 'indeed_us', 'name': 'Indeed', 'region': 'US', 'domains': ['indeed.com'], 'automation_mode': 'search_and_autofill', 'notes': 'Direct search link + Indeed Apply multi-step autofill'},
    {'id': 'linkedin_us', 'name': 'LinkedIn Jobs', 'region': 'US', 'domains': ['linkedin.com'], 'automation_mode': 'search_and_autofill', 'notes': 'Direct search link + Easy Apply autofill'},
    {'id': 'glassdoor', 'name': 'Glassdoor', 'region': 'US', 'domains': ['glassdoor.com'], 'automation_mode': 'search_and_autofill', 'notes': 'Direct search link + Easy Apply autofill'},
    {'id': 'ziprecruiter', 'name': 'ZipRecruiter', 'region': 'US', 'domains': ['ziprecruiter.com'], 'automation_mode': 'search_and_autofill', 'notes': 'Direct search link + 1-Click/question autofill'},
    {'id': 'careerbuilder', 'name': 'CareerBuilder', 'region': 'US', 'domains': ['careerbuilder.com'], 'automation_mode': 'search_and_autofill', 'notes': 'Direct search link + application form autofill'},
    {'id': 'monster', 'name': 'Monster', 'region': 'US', 'domains': ['monster.com'], 'automation_mode': 'search_and_autofill', 'notes': 'Direct search link + form autofill'},
    {'id': 'simplyhired', 'name': 'SimplyHired', 'region': 'US', 'domains': ['simplyhired.com'], 'automation_mode': 'search_and_autofill', 'notes': 'Direct search link + redirect ATS autofill'},
    {'id': 'builtin', 'name': 'Built In', 'region': 'US', 'domains': ['builtin.com'], 'automation_mode': 'search_and_autofill', 'notes': 'Direct search link + external ATS form autofill'},
    {'id': 'robert_half', 'name': 'Robert Half', 'region': 'US', 'domains': ['roberthalf.com'], 'automation_mode': 'search_and_autofill', 'notes': 'Direct search link + staffing application autofill'},
    {'id': 'randstad', 'name': 'Randstad', 'region': 'US', 'domains': ['randstadusa.com', 'randstad.com'], 'automation_mode': 'search_and_autofill', 'notes': 'Direct search link + application form autofill'},
]

ATS_ADAPTERS: list[dict[str, Any]] = [
    {'id': 'workday', 'name': 'Workday', 'domains': ['myworkdayjobs.com', 'workday.com'], 'automation_mode': 'browser_adapter'},
    {'id': 'greenhouse', 'name': 'Greenhouse', 'domains': ['greenhouse.io'], 'automation_mode': 'browser_and_api_adapter'},
    {'id': 'lever', 'name': 'Lever', 'domains': ['lever.co'], 'automation_mode': 'browser_adapter'},
    {'id': 'ashby', 'name': 'Ashby', 'domains': ['ashbyhq.com'], 'automation_mode': 'browser_adapter'},
    {'id': 'smartrecruiters', 'name': 'SmartRecruiters', 'domains': ['smartrecruiters.com'], 'automation_mode': 'browser_adapter'},
    {'id': 'remotive', 'name': 'Remotive', 'domains': ['remotive.com'], 'automation_mode': 'public_feed_and_autofill'},
    {'id': 'himalayas', 'name': 'Himalayas', 'domains': ['himalayas.app'], 'automation_mode': 'public_feed_and_autofill'},
]


def detect_portal(url: str, source: str = '') -> str:
    low = f'{url or ""} {source or ""}'.lower()
    for group in (ATS_ADAPTERS, INDIA_PORTALS, USA_PORTALS):
        for p in group:
            if any(d in low for d in p['domains']) or p['name'].lower() in low:
                return p['name']
    if 'ycombinator' in low or 'workatastartup' in low:
        return 'Y Combinator Jobs'
    if 'news.ycombinator' in low:
        return 'Hacker News'
    return source.strip() or 'Direct / Other'


def portal_catalog() -> dict[str, Any]:
    in_links = build_portal_search_links('Software Engineer', 'India', 'IN')
    us_links = build_portal_search_links('Software Engineer', 'United States', 'US')
    def enrich(items: list[dict[str, Any]], links: dict[str, str]) -> list[dict[str, Any]]:
        out = []
        for p in items:
            domain = p['domains'][0] if p.get('domains') else ''
            base_url = f'https://{domain}' if domain else ''
            mode = 'full_adapter' if p.get('automation_mode') in ('browser_adapter', 'browser_and_api_adapter') else 'search_and_autofill'
            out.append({**p, 'url': base_url, 'search_url': links.get(p['name'], base_url), 'adapter_mode': mode})
        return out
    return {
        'india': enrich(INDIA_PORTALS, in_links),
        'usa': enrich(USA_PORTALS, us_links),
        'ats': [{**p, 'adapter_mode': 'full_adapter' if 'browser' in p.get('automation_mode', '') else 'search_and_autofill'} for p in ATS_ADAPTERS],
    }


def build_portal_search_links(title: str, location: str, country: str = 'US') -> dict[str, str]:
    q = urllib.parse.quote_plus(title or 'Software Engineer')
    slug = urllib.parse.quote_plus(re.sub(r'[^a-z0-9]+', '-', (title or 'software-engineer').lower()).strip('-'))
    loc = urllib.parse.quote_plus(location or ('India' if country.upper() == 'IN' else 'United States'))
    loc_slug = urllib.parse.quote_plus(re.sub(r'[^a-z0-9]+', '-', (location or 'india').lower()).strip('-'))
    if (country or 'US').upper() == 'IN':
        return {
            'Hirist': f'https://www.hirist.tech/k/{slug}-jobs?q={q}',
            'Naukri': f'https://www.naukri.com/{slug}-jobs-in-{loc_slug}',
            'LinkedIn Jobs': f'https://www.linkedin.com/jobs/search/?keywords={q}&location={loc}',
            'Indeed': f'https://in.indeed.com/jobs?q={q}&l={loc}',
            'Foundit (Monster)': f'https://www.foundit.in/srp/results?query={q}&locations={loc}',
            'Instahyre': f'https://www.instahyre.com/search-jobs/?search=true&job_functions=&skills={q}',
            'Cutshort': f'https://cutshort.io/jobs?search={q}',
            'iimjobs': f'https://www.iimjobs.com/k/{slug}-jobs?q={q}',
            'Internshala': f'https://internshala.com/jobs/{slug}-jobs/',
            'Wellfound': f'https://wellfound.com/jobs?q={q}',
            'TimesJobs': f'https://www.timesjobs.com/candidate/job-search.html?searchType=personalizedSearch&from=submit&txtKeywords={q}&txtLocation={loc}',
            'Shine': f'https://www.shine.com/job-search/{slug}-jobs-in-{loc_slug}',
            'Freshersworld': f'https://www.freshersworld.com/jobs/jobsearch/{slug}-jobs',
            'Apna': f'https://apna.co/jobs?search={q}&location={loc}',
            'Unstop': f'https://unstop.com/jobs?searchTerm={q}',
            'Remotive': f'https://remotive.com/remote-jobs?query={q}',
            'Himalayas': f'https://himalayas.app/jobs?q={q}',
        }
    return {
        'Insight Global': f'https://jobs.insightglobal.com/find_a_job/?keywords={q}&location={loc}',
        'Dice': f'https://www.dice.com/jobs?q={q}&location={loc}',
        'Indeed': f'https://www.indeed.com/jobs?q={q}&l={loc}',
        'LinkedIn Jobs': f'https://www.linkedin.com/jobs/search/?keywords={q}&location={loc}',
        'Glassdoor': f'https://www.glassdoor.com/Job/jobs.htm?sc.keyword={q}',
        'ZipRecruiter': f'https://www.ziprecruiter.com/jobs-search?search={q}&location={loc}',
        'CareerBuilder': f'https://www.careerbuilder.com/jobs?keywords={q}&location={loc}',
        'Monster': f'https://www.monster.com/jobs/search?q={q}&where={loc}',
        'SimplyHired': f'https://www.simplyhired.com/search?q={q}&l={loc}',
        'Built In': f'https://builtin.com/jobs?search={q}',
        'Robert Half': f'https://www.roberthalf.com/us/en/jobs/{slug}',
        'Randstad': f'https://www.randstadusa.com/jobs/s-{slug}/',
        'Remotive': f'https://remotive.com/remote-jobs?query={q}',
        'Himalayas': f'https://himalayas.app/jobs?q={q}',
        'YC Jobs': f'https://www.ycombinator.com/jobs?query={q}',
    }


def extract_meta_tag(html_text: str, *names: str) -> str:
    for name in names:
        pat = rf'<meta[^>]+(?:name|property)=["\']{re.escape(name)}["\'][^>]+content=["\']([^"\']+)["\']'
        m = re.search(pat, html_text, re.I)
        if m:
            return html.unescape(re.sub(r'\s+', ' ', m.group(1))).strip()
    return ''


def infer_work_mode(text: str) -> str:
    low = (text or '').lower()
    if re.search(r'\b(remote|work from home|wfh|distributed)\b', low):
        return 'remote'
    if re.search(r'\b(hybrid|flexible work)\b', low):
        return 'hybrid'
    if re.search(r'\b(on-?site|onsite|in-?office)\b', low):
        return 'onsite'
    return ''


def infer_experience_level(text: str) -> str:
    low = (text or '').lower()
    if re.search(r'\b(intern|internship|fresher|entry[\s\-]level|graduate|0[\-\s]1\s*year)\b', low):
        return 'entry'
    if re.search(r'\b(staff|principal|architect|director|lead|vp|8\+\s*years|10\+\s*years)\b', low):
        return 'senior'
    if re.search(r'\b(senior|sr\.?|5\+\s*years|6\+\s*years|7\+\s*years)\b', low):
        return 'senior'
    if re.search(r'\b(mid[\-\s]level|associate|2[\-\s]5\s*years|3\+\s*years)\b', low):
        return 'mid'
    return ''


def extract_job_metadata_from_url(url: str, fallback_company: str = '', fallback_title: str = '', fallback_location: str = '') -> tuple[dict[str, Any], list[str]]:
    """Fetch public job page HTML/JSON-LD when reachable and fall back cleanly to URL parsing."""
    warnings: list[str] = []
    portal = detect_portal(url)
    parsed = urllib.parse.urlsplit(url)
    host = parsed.netloc.lower()
    path_parts = [urllib.parse.unquote(p) for p in parsed.path.split('/') if p]

    guessed_company = fallback_company.strip()
    if not guessed_company:
        if 'myworkdayjobs' in host:
            guessed_company = host.split('.')[0].replace('-', ' ').title()
        elif 'greenhouse' in host or 'lever.co' in host or 'ashbyhq' in host:
            guessed_company = (path_parts[0] if path_parts else host).replace('-', ' ').title()
        else:
            guessed_company = portal if portal != 'Direct / Other' else host.replace('www.', '').split('.')[0].title()

    guessed_title = fallback_title.strip()
    if not guessed_title and path_parts:
        candidate_slug = max(path_parts, key=len)
        candidate_slug = re.sub(r'[-_]\d+$', '', candidate_slug)
        guessed_title = re.sub(r'[-_]+', ' ', candidate_slug).strip().title()[:120]

    data: dict[str, Any] = {
        'company': guessed_company or 'Company listed on portal',
        'job_title': guessed_title or f'{portal} Opportunity',
        'job_url': url,
        'apply_url': url,
        'location': fallback_location.strip(),
        'description': '',
        'skills': [],
        'employment_type': '',
        'salary': '',
        'source': portal,
        'portal': portal,
        'work_mode': '',
        'experience_level': '',
        'is_expired': 0,
        'application_type': 'long' if portal == 'Workday' else ('short' if portal in ('Hirist', 'Insight Global', 'Greenhouse', 'Lever') else 'unknown'),
    }

    try:
        req = urllib.request.Request(url, headers={
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) JobPilot/0.11',
            'Accept': 'text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8',
        })
        with urllib.request.urlopen(req, timeout=10) as resp:
            raw = resp.read(350000).decode('utf-8', errors='replace')
            if re.search(r'(job (has )?expired|position (has been )?(filled|closed)|no longer accepting applications)', raw, re.I):
                data['is_expired'] = 1
                warnings.append('Page contains text indicating this posting may be closed or expired.')

            # Check Schema.org JobPosting JSON-LD
            for m in re.finditer(r'<script[^>]+type=["\']application/ld\+json["\'][^>]*>(.*?)</script>', raw, re.I | re.S):
                try:
                    blob = json.loads(html.unescape(m.group(1).strip()))
                    items = blob if isinstance(blob, list) else (blob.get('@graph', [blob]) if isinstance(blob, dict) else [])
                    for item in items:
                        if isinstance(item, dict) and ('JobPosting' in str(item.get('@type', ''))):
                            if item.get('title') and not fallback_title:
                                data['job_title'] = re.sub(r'\s+', ' ', str(item['title'])).strip()[:160]
                            org = item.get('hiringOrganization')
                            if isinstance(org, dict) and org.get('name') and not fallback_company:
                                data['company'] = re.sub(r'\s+', ' ', str(org['name'])).strip()[:120]
                            if item.get('description'):
                                clean_desc = re.sub(r'<[^>]+>', ' ', html.unescape(str(item['description'])))
                                data['description'] = re.sub(r'\s+', ' ', clean_desc).strip()[:15000]
                            if item.get('employmentType'):
                                data['employment_type'] = str(item['employmentType'])[:80]
                            loc = item.get('jobLocation')
                            if isinstance(loc, dict):
                                addr = loc.get('address') or {}
                                if isinstance(addr, dict):
                                    bits = [addr.get('addressLocality'), addr.get('addressRegion'), addr.get('addressCountry')]
                                    data['location'] = ', '.join(str(b) for b in bits if b)
                            break
                except Exception:
                    continue

            og_title = extract_meta_tag(raw, 'og:title', 'twitter:title')
            title_tag = re.search(r'<title[^>]*>(.*?)</title>', raw, re.I | re.S)
            if not fallback_title and (og_title or title_tag) and data['job_title'] == (guessed_title or f'{portal} Opportunity'):
                cand_t = og_title or html.unescape(re.sub(r'\s+', ' ', title_tag.group(1))).strip()
                if cand_t and len(cand_t) > 3 and not re.search(r'just a moment|cloudflare|access denied|sign in', cand_t, re.I):
                    data['job_title'] = cand_t.split('|')[0].strip()[:160]

            if not data['description']:
                og_desc = extract_meta_tag(raw, 'og:description', 'description')
                if og_desc:
                    data['description'] = og_desc[:5000]
    except urllib.error.HTTPError as exc:
        if exc.code in (404, 410):
            data['is_expired'] = 1
            warnings.append(f'URL returned HTTP {exc.code}; posting may be unavailable or expired.')
        else:
            warnings.append(f'Live metadata fetch returned HTTP {exc.code}; imported using URL structure.')
    except Exception as exc:
        warnings.append(f'Could not fetch live page metadata ({str(exc)[:80]}); imported using URL details.')

    full_text = f"{data['job_title']} {data['location']} {data['description']}"
    data['work_mode'] = infer_work_mode(full_text)
    data['experience_level'] = infer_experience_level(full_text)
    return data, warnings
