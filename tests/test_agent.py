"""No network and no key needed: .venv/bin/python -m unittest discover tests"""
import json
import os
import sys
import unittest
from pathlib import Path

os.environ["SENTRY_DSN"] = "https://test@localhost/1"  # never sent to: nothing here opens a span
R = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(R / "agent"))
import read  # noqa: E402
import trace as T  # noqa: E402


class Cost(unittest.TestCase):
    def test_one_hour_cache_write_costs_twice_the_input_price(self):
        c = T.cost({"input_tokens": 0, "cache_creation_input_tokens": 1_000, "cache_creation": {"ephemeral_1h_input_tokens": 1_000}}, 0)
        self.assertAlmostEqual(c["gen_ai.cost.total_tokens"], 1_000 * .20 / 1e6)

    def test_long_prompts_use_the_higher_prices(self):
        self.assertAlmostEqual(T.cost({"input_tokens": 100_001}, 10)["gen_ai.cost.total_tokens"], (100_001 * .5 + 10 * 2.5) / 1e6)

    def test_parts_add_up(self):
        c = T.cost({"input_tokens": 5, "cache_read_input_tokens": 900, "cache_creation_input_tokens": 70}, 40)
        self.assertAlmostEqual(c["gen_ai.cost.total_tokens"], c["gen_ai.cost.input_tokens"] + c["gen_ai.cost.output_tokens"])


class ShareLoaded(unittest.TestCase):
    def test_short_last_page(self):
        r = T.Run("v1", "", "", post_chars=12_017)
        r.pages = {1}
        self.assertEqual(r.post_attrs()["post.share_loaded"], 0.416)
        r.pages = {1, 2, 3}
        self.assertEqual(r.post_attrs()["post.share_loaded"], 1.0)


class Page(unittest.TestCase):
    def setUp(self):
        self.d = json.loads((R / "site/cards.json").read_text())

    def test_links_quotes_and_totals(self):
        for c in self.d["cards"]:
            self.assertTrue(c["url"].startswith("https://dev.to/"))
            self.assertLessEqual(len(c["quote"]), 204)
        self.assertEqual(self.d["sure"] + self.d["not_sure"], self.d["posts"])
        self.assertEqual(sum(c["sure"] for c in self.d["categories"]), self.d["sure"])

    def test_removed_posts_stay_off_the_page(self):
        self.assertFalse(set(json.loads((R / "data/removed.json").read_text())) & {c["id"] for c in self.d["cards"]})


class Reader(unittest.TestCase):
    def test_quote_match_ignores_line_breaks_only(self):
        self.assertIn(read.flat("the tool\n failed"), read.flat("Then the  tool failed."))
        self.assertNotIn(read.flat("the tool passed"), read.flat("Then the tool failed."))


if __name__ == "__main__":
    unittest.main()
