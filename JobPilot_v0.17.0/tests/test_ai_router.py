import unittest
from unittest.mock import patch
from backend.ai_router import generate, AIProviderError
from backend.universal.platform_detector import detect_platform

class AIRouterTests(unittest.TestCase):
    def test_provider_order_and_fallback(self):
        calls=[]
        def fake(url, headers, body, timeout):
            calls.append(url)
            if "groq" in url: raise RuntimeError("temporary outage")
            if "generativelanguage" in url:
                return {"candidates":[{"content":{"parts":[{"text":"fallback answer"}]}}]}
            raise AssertionError(url)
        with patch("backend.ai_router._post", side_effect=fake):
            text, provider, model=generate(
                [{"role":"user","content":"hello"}],
                {"groq_api_key":"g","gemini_api_key":"m"},
                timeout=1
            )
        self.assertEqual(text,"fallback answer")
        self.assertEqual(provider,"Gemini")
        self.assertEqual(len(calls),2)

    def test_no_provider_is_actionable(self):
        with self.assertRaises(AIProviderError):
            generate([{"role":"user","content":"hi"}],{})

    def test_provider_model_override(self):
        with patch("backend.ai_router._post", return_value={"choices":[{"message":{"content":"ok"}}]}) as post:
            text, provider, model=generate([{"role":"user","content":"hi"}],
                {"groq_api_key":"secret","groq_model":"test-model"})
        self.assertEqual((text,provider,model),("ok","Groq","test-model"))
        self.assertIn("test-model",str(post.call_args))

class PlatformDetectorTests(unittest.TestCase):
    def test_known_ats(self):
        self.assertEqual(detect_platform("https://acme.myworkdayjobs.com/en-US/jobs")["platform_id"],"workday")
        self.assertEqual(detect_platform("https://jobs.lever.co/acme/123")["platform_id"],"lever")
        self.assertEqual(detect_platform("https://boards.greenhouse.io/acme")["platform_id"],"greenhouse")

    def test_unknown_falls_back_to_generic(self):
        result=detect_platform("https://careers.example.org/jobs/1")
        self.assertEqual(result["mode"],"adaptive_generic")
        self.assertEqual(result["confidence"],"low")

if __name__=="__main__": unittest.main()
