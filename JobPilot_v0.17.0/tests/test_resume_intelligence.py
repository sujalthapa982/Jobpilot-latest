from backend.resume_intelligence import resume_suggestions
from backend.main import extract_profile

def test_overlap_and_unknown_skills():
    p=extract_profile('Demo Applicant\nDemo@example.com\nSkills\nRust, Kubernetes, Terraform\nExperience\nEngineer Jan 2020 - Dec 2020\nEngineer Jun 2020 - May 2021\nEducation\nBachelor of Science')
    assert 'Rust' in p['skills'] and 'Kubernetes' in p['skills']
    assert p['suggested_answers']['Total Experience']['value']=='1.42'
    assert p['suggested_answers']['Total Experience']['status']=='needs_review'
    assert 'Expected CTC' not in p['suggested_answers']
