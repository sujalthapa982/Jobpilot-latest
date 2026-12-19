import tempfile, unittest
from pathlib import Path
from unittest.mock import patch
from backend import main as m
from fastapi.testclient import TestClient

class CVStorageTests(unittest.TestCase):
    def test_migration_upload_isolation_replace_and_delete(self):
        with tempfile.TemporaryDirectory() as temp, patch.object(m,'DB',Path(temp)/'db.sqlite'), patch.object(m,'RESUMES',Path(temp)):
            m.init_db()
            with m.conn() as c:
                # recreate old schema in place to exercise additive migration on populated data
                c.execute('ALTER TABLE candidates DROP COLUMN cv_name')
                c.execute('ALTER TABLE candidates DROP COLUMN cv_path')
                t=m.now(); resume=Path(temp)/'old_resume.pdf'; resume.write_bytes(b'%PDF-original')
                c.execute('insert into candidates(id,name,email,resume_path,resume_name,created_at,updated_at) values(?,?,?,?,?,?,?)',('a','Dummy A','a@example.test',str(resume),'original.pdf',t,t))
                c.execute('insert into candidates(id,name,created_at,updated_at) values(?,?,?,?)',('b','Dummy B',t,t))
            m.init_db(); client=TestClient(m.app)
            r=client.post('/api/candidates/a/cv',files={'file':('cv.pdf',b'%PDF-dummyCV','application/pdf')});self.assertEqual(r.status_code,200,r.text)
            self.assertEqual(r.json()['candidate']['resume_name'],'original.pdf');self.assertEqual(r.json()['candidate']['cv_name'],'cv.pdf')
            self.assertEqual(client.get('/api/extension/cv/a').content,b'%PDF-dummyCV');self.assertEqual(client.get('/api/extension/cv/b').status_code,404)
            old_cv=Path(r.json()['candidate']['cv_path'])
            r=client.post('/api/candidates/a/cv',files={'file':('new.pdf',b'%PDF-newCV','application/pdf')});self.assertEqual(r.status_code,200);self.assertFalse(old_cv.exists());self.assertEqual(resume.read_bytes(),b'%PDF-original')
            new_cv=Path(r.json()['candidate']['cv_path']);self.assertEqual(client.delete('/api/candidates/a').status_code,200);self.assertFalse(new_cv.exists());self.assertFalse(resume.exists())
    def test_status_mapping(self):
        self.assertEqual(m.automation_state('needs_review','validation'),'NEEDS_INFO')
        self.assertEqual(m.automation_state('needs_review','review_before_submit'),'READY_FOR_REVIEW')
        self.assertEqual(m.automation_state('submission_unknown','response'),'READY_FOR_REVIEW')
        self.assertEqual(m.automation_state('in_progress','filling'),'FILLING')
        self.assertEqual(m.automation_state('submitted','confirmation'),'SUBMITTED')
