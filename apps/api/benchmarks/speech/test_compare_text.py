"""Run with: python -m unittest (in this folder)"""
import unittest

from compare_text import corrected_versions, measure

SAID = "A var loop, using argon2 and a salt for every user"
TERMS = ["var loop", "argon2", "salt"]


class CompareText(unittest.TestCase):
    def test_same_words_in_another_spelling_are_not_mistakes(self):
        self.assertEqual(
            measure(SAID, "a var loop using argon 2 and a salt, for every user.", TERMS),
            {"words": 11, "wordErrors": 0, "terms": 3, "termsMissed": 0},
        )

    def test_counts_missed_technical_words(self):
        result = measure(SAID, "a vi loop using argon 2 and assault for every user", TERMS)
        self.assertEqual(result["wordErrors"], 3)
        self.assertEqual(result["termsMissed"], 2)

    def test_corrects_only_the_chosen_kind(self):
        result = corrected_versions(SAID, "a vi loop using argon 2 and a salt for very user", TERMS, seed=1)
        self.assertEqual(result["technicalCorrected"], "a var loop using argon 2 and a salt for very user")
        self.assertEqual(result["everydayCorrected"], "a vi loop using argon 2 and a salt for every user")

    def test_handles_an_empty_transcript(self):
        self.assertEqual(measure(SAID, "", TERMS)["termsMissed"], 3)


if __name__ == "__main__":
    unittest.main()
