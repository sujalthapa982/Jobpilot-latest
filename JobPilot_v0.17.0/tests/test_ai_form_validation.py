import unittest
from backend.main import validate_ai_form_proposals

class AIFormValidationTests(unittest.TestCase):
    def test_exact_candidate_fact_is_allowed(self):
        result=validate_ai_form_proposals([{'index':0,'candidate_value':'Python','confidence':'high'}], {'skills':['Python']}, 1)
        self.assertEqual(result[0]['candidate_value'],'Python')
        self.assertFalse(result[0]['requires_review'])

    def test_hallucinated_value_is_rejected(self):
        result=validate_ai_form_proposals([{'index':0,'candidate_value':'10 years of experience','confidence':'high'}], {'experience':['2 years']}, 1)
        self.assertEqual(result[0]['candidate_value'],'')
        self.assertTrue(result[0]['requires_review'])

    def test_out_of_range_and_malformed_indices_are_ignored(self):
        result=validate_ai_form_proposals([{'index':9,'candidate_value':'Python'},{'index':'bad','candidate_value':'Python'}], {'skills':['Python']}, 1)
        self.assertEqual(result,[])

if __name__=='__main__': unittest.main()
