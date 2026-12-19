from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]

class WinterUIWiringTests(unittest.TestCase):
    def test_theme_and_snow_controls_exist(self):
        html = (ROOT / "frontend/index.html").read_text(encoding="utf-8")
        self.assertIn('id="theme-toggle"', html)
        self.assertIn('id="snow-settings-toggle"', html)
        self.assertIn('id="winter-snow"', html)
        self.assertIn('id="snow-popover"', html)

    def test_canvas_is_above_app_and_non_interactive(self):
        css = (ROOT / "frontend/winter-edition.css").read_text(encoding="utf-8")
        self.assertIn("z-index:6!important", css)
        self.assertIn("pointer-events:none!important", css)

    def test_dark_theme_and_scene_lighting_exist(self):
        css = (ROOT / "frontend/winter-edition.css").read_text(encoding="utf-8")
        js = (ROOT / "frontend/app.js").read_text(encoding="utf-8")
        self.assertIn("body.jp-dark", css)
        self.assertIn("jpCabinWindow", css)
        self.assertIn("jpTreeLight", css)
        self.assertIn("applyTheme(theme==='dark'?'light':'dark')", js)

    def test_final_snow_canvas_is_below_application_shell(self):
        css = (ROOT / "frontend/winter-edition.css").read_text(encoding="utf-8")
        self.assertIn("z-index:0!important", css)
        self.assertIn("isolation:isolate", css)
        self.assertIn("pointer-events:none!important", css)

if __name__ == "__main__":
    unittest.main()


    def test_final_snow_canvas_is_below_application_shell(self):
        css = (ROOT / "frontend/winter-edition.css").read_text(encoding="utf-8")
        self.assertIn("z-index:0!important", css)
        self.assertIn("z-index:1!important;\n  isolation:isolate", css)
        self.assertIn("pointer-events:none!important", css)
