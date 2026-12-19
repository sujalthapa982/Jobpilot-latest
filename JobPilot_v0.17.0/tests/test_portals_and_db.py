import os
import sys
import tempfile
import unittest
from unittest.mock import patch
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from backend import portals  # noqa: E402


class TestPortalRegistry(unittest.TestCase):
    def test_catalog_counts_and_enrichment(self):
        cat = portals.portal_catalog()
        self.assertEqual(len(cat['india']), 15)
        self.assertEqual(len(cat['usa']), 12)
        self.assertGreaterEqual(len(cat['ats']), 7)
        for region_key in ('india', 'usa'):
            for item in cat[region_key]:
                self.assertTrue(item['url'].startswith('https://'))
                self.assertTrue(item['search_url'].startswith('https://'))
                self.assertIn(item['adapter_mode'], ('full_adapter', 'search_and_autofill'))

    def test_detect_portal_india_usa_ats(self):
        self.assertEqual(portals.detect_portal('https://www.hirist.tech/j/12345'), 'Hirist')
        self.assertEqual(portals.detect_portal('https://jobs.insightglobal.com/job/999'), 'Insight Global')
        self.assertEqual(portals.detect_portal('https://acme.wd5.myworkdayjobs.com/en-US/Careers/job/DevOps'), 'Workday')
        self.assertEqual(portals.detect_portal('https://www.naukri.com/job-listings-123'), 'Naukri')
        self.assertEqual(portals.detect_portal('https://www.dice.com/job-detail/abc'), 'Dice')
        self.assertEqual(portals.detect_portal('https://boards.greenhouse.io/acme/jobs/1'), 'Greenhouse')

    def test_search_links_and_inference(self):
        in_links = portals.build_portal_search_links('Backend Engineer', 'Bengaluru', 'IN')
        us_links = portals.build_portal_search_links('Cloud Engineer', 'Austin, TX', 'US')
        self.assertIn('Hirist', in_links)
        self.assertIn('Naukri', in_links)
        self.assertIn('Unstop', in_links)
        self.assertIn('Insight Global', us_links)
        self.assertIn('Dice', us_links)
        self.assertEqual(portals.infer_work_mode('Remote DevOps Engineer'), 'remote')
        self.assertEqual(portals.infer_work_mode('Platform Engineer Hybrid schedule 2 days in office'), 'hybrid')
        self.assertEqual(portals.infer_experience_level('Senior SRE'), 'senior')
        self.assertEqual(portals.infer_experience_level('Junior Python Developer 0-1 year'), 'entry')

    def test_url_metadata_fallback_handles_offline_cleanly(self):
        meta, warnings = portals.extract_job_metadata_from_url('http://127.0.0.1:9/careers/senior-devops-engineer-123')
        self.assertEqual(meta['portal'], 'Direct / Other')
        self.assertTrue(meta['job_title'])
        self.assertEqual(meta['experience_level'], 'senior')
        self.assertTrue(len(warnings) >= 1)

    def test_fixtures_exist_and_well_formed(self):
        hirist = (ROOT / 'frontend' / 'hirist-demo.html').read_text(encoding='utf-8')
        insight = (ROOT / 'frontend' / 'insight-demo.html').read_text(encoding='utf-8')
        idx = (ROOT / 'frontend' / 'index.html').read_text(encoding='utf-8')
        appjs = (ROOT / 'frontend' / 'app.js').read_text(encoding='utf-8')
        self.assertIn('data-portal="hirist"', hirist)
        self.assertIn('current_ctc', hirist)
        self.assertIn('notice_period', hirist)
        self.assertIn('data-portal="insight-global"', insight)
        self.assertIn('privacy_consent', insight)
        self.assertIn('id="greeting-heading"', idx)
        self.assertIn('YOU JUST PILOTED!', appjs)


class TestBackendOptionalFastAPI(unittest.TestCase):
    def test_skip_and_analytics_when_fastapi_available(self):
        try:
            import fastapi  # noqa: F401
        except ImportError:
            self.skipTest('fastapi not installed in system Python (use .venv on target host)')

        from fastapi.testclient import TestClient  # noqa: E402

        with tempfile.TemporaryDirectory() as tmp:
            os.environ['JOBPILOT_DATA_DIR'] = tmp
            import backend.main as app_mod  # noqa: E402
            with patch.object(app_mod,'DB',Path(tmp)/'db.sqlite'), TestClient(app_mod.app) as client:
                app_mod.init_db()
                c_res = client.post('/api/candidates', json={
                    'name': 'Priya Nair',
                    'email': 'priya@example.com',
                    'skills': ['Python', 'AWS'],
                })
                # Extension routes are intentionally accessible locally; auth needed for dashboard endpoints
                if c_res.status_code == 401:
                    client.post('/api/auth/register', json={'email': 'owner@example.com', 'password': 'Password1234!'})
                    c_res = client.post('/api/candidates', json={
                        'name': 'Priya Nair',
                        'email': 'priya@example.com',
                        'skills': ['Python', 'AWS'],
                    })
                self.assertEqual(c_res.status_code, 200)
                cid = c_res.json()['id']

                imp = client.post('/api/jobs/import-url', json={
                    'url': 'https://www.hirist.tech/j/senior-python-engineer-42',
                    'company': 'Acme India',
                    'job_title': 'Senior Python Engineer',
                })
                self.assertEqual(imp.status_code, 200)
                job_id = imp.json()['job']['id']
                self.assertEqual(imp.json()['job']['portal'], 'Hirist')

                prep = client.post('/api/applications/prepare', json={'candidate_id': cid, 'job_ids': [job_id], 'threshold': 0})
                self.assertEqual(prep.status_code, 200)
                aid = prep.json()['queue'][0]['application_id']

                skip = client.post('/api/extension/report', json={
                    'application_id': aid,
                    'status': 'skipped',
                    'stage': 'manual_skip',
                    'message': 'Skipped in test',
                })
                self.assertEqual(skip.status_code, 200)

                career = client.patch(f'/api/applications/{aid}/career', json={
                    'status': 'interview',
                    'follow_up_at': '2026-12-20',
                    'notes': 'Tech round scheduled',
                })
                self.assertEqual(career.status_code, 200)

                analytics = client.get('/api/analytics')
                self.assertEqual(analytics.status_code, 200)
                self.assertEqual(analytics.json()['interviews'], 1)


if __name__ == '__main__':
    unittest.main()
