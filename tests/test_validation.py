"""Unit tests for Phase 1 Malayalam question validation logic."""

import copy
import json
from pathlib import Path
import unittest

from scripts.validate_questions import check_text_anomalies, validate_questions


def make_question(num: int, **overrides) -> dict:
    item = {
        "id": f"Q{num:03d}",
        "source_page": 1,
        "page_image": "data/pages/page-01.png",
        "question_ml": "ആര്‍ക്കാണ് ലൈഫ് ഇന്‍ഷ്വറന്‍സ് പോളിസിയില്‍ സംരക്ഷണം ലഭിക്കുന്നത്?",
        "options": {
            "a": "ഇന്‍ഷ്വറര്‍",
            "b": "ഇന്‍ഷ്വര്‍ ചെയ്ത വ്യക്തി",
            "c": "ഇന്‍ഷ്വറന്‍സ് ഏജന്റ്",
            "d": "ഇന്‍ഷ്വറന്‍സ് ബ്രോക്കര്‍",
        },
        "correct_answer": "b",
        "answer_source": "answer_key",
        "explanation_ml": "",
        "confidence": "high",
        "needs_review": False,
        "review_reason": "",
    }
    item.update(overrides)
    return item


class ValidateQuestionsTests(unittest.TestCase):
    def test_valid_full_dataset(self) -> None:
        questions = [make_question(i) for i in range(1, 281)]
        res = validate_questions(questions, expected_total=280)
        self.assertTrue(res["valid"], res["errors"])
        self.assertEqual(res["total"], 280)
        self.assertEqual(res["missing_numbers"], [])
        self.assertEqual(res["extra_numbers"], [])
        self.assertEqual(res["duplicate_numbers"], [])

    def test_detects_missing_and_duplicate_numbers(self) -> None:
        questions = [make_question(i) for i in range(1, 281) if i != 8]
        questions.append(make_question(7))
        res = validate_questions(questions, expected_total=280)
        self.assertFalse(res["valid"])
        self.assertEqual(res["missing_numbers"], [8])
        self.assertEqual(res["duplicate_numbers"], [7])

    def test_requires_needs_review_for_inferred_answer(self) -> None:
        questions = [make_question(1, answer_source="inferred", needs_review=False)]
        res = validate_questions(questions, expected_total=1)
        self.assertFalse(res["valid"])
        self.assertTrue(any("inferred" in e for e in res["errors"]))

    def test_requires_flagging_short_or_mixed_script_text(self) -> None:
        q_short = make_question(1, question_ml="#NAME?", needs_review=False)
        res_short = validate_questions([q_short], expected_total=1)
        self.assertFalse(res_short["valid"])

        q_mixed = make_question(1, question_ml="ഇന്‍ഷ്വറന്‍സ്abc പോളിസി എന്താണ്?", needs_review=False)
        res_mixed = validate_questions([q_mixed], expected_total=1)
        self.assertFalse(res_mixed["valid"])

        q_flagged = copy.deepcopy(q_mixed)
        q_flagged["needs_review"] = True
        q_flagged["review_reason"] = "Latin letters mixed into Malayalam"
        res_ok = validate_questions([q_flagged], expected_total=1)
        self.assertTrue(res_ok["valid"], res_ok["errors"])

    def test_detects_empty_option_and_missing_correct_option(self) -> None:
        q_empty = make_question(
            1,
            options={"a": "ഒന്ന്", "b": "", "c": "മൂന്ന്", "d": "നാല്"},
            correct_answer="b",
        )
        res = validate_questions([q_empty], expected_total=1)
        self.assertFalse(res["valid"])
        self.assertTrue(any("option 'b' is empty" in e for e in res["errors"]))

    def test_allowlist_permits_only_approved_tokens_and_source_typos(self) -> None:
        allowed_cases = [
            ("Q001", "question_ml", "ഇന്‍ഷ്വറന്‍സ് (ULIP) (NBFC) (SEBI) (TPAs) (IGMS) (GRA) (USA) എന്താണ്?"),
            ("Q002", "question_ml", "I: ഒന്ന് II: രണ്ട് III: മൂന്ന് IV: നാല്"),
            ("Q002", "options.a", "Iഉം IIഉം"),
            ("Q002", "options.b", "IIഉം IIIഉം"),
            ("Q002", "options.c", "Iഉം IVഉം"),
            ("Q002", "options.d", "Iഉം IIഉം,IIIഉം IVഉം"),
            ("Q003", "question_ml", "(i) ഒന്ന് (ii) രണ്ട് (iii) മൂന്ന് (iv) നാല്"),
            ("Q003", "options.a", "(i) മാത്രം"),
            ("Q003", "options.b", "(i)ഉം (ii)ഉം"),
            ("Q003", "options.c", "(iii)മാത്രം"),
            ("Q003", "options.d", "(iv) മാത്രം"),
            ("Q063", "question_ml", "വിശാല്‍ 25 വര്‍ഷം കാലാവധിയുള്ള ഇന്‍ഷ്വറന്‍സ്‌ എടുത്തിരുന്നു. ഏതുതരം പ്ലാനാണ്‌ രാഹുല്‍ എടുത്തിരുന്നത്‌?"),
            ("Q120", "options.c", "എഴുതി രേഖാ+E343 മൂലം അറിയിക്കണം"),
            ("Q143", "question_ml", "താഴെ കൊടുത്തിരിക്കുന്നതില്+B371 ഏതാണ്‌ ഉദാഹരണമല്ലാത്തത്‌."),
            ("Q165", "options.b", "വസ്തുവിനെ വിലയിരുത്തല്‍.D389"),
            ("Q273", "question_ml", "I: അംഗീകൃതം II: അംഗ്യകൃതമല്ലാത്തത്‌ a: പാസ്പോര്‍ട്ട്‌ b: ജാതകം c: സര്‍ട്ടിഫിക്കേറ്റ്‌"),
            ("Q273", "options.a", "I b"),
            ("Q273", "options.b", "I c"),
            ("Q273", "options.c", "II a"),
            ("Q273", "options.d", "I a"),
        ]
        for qid, field, text in allowed_cases:
            self.assertEqual(
                check_text_anomalies(text, field, check_short=(field == "question_ml"), qid=qid),
                [],
                f"Expected no anomalies for {qid} {field}",
            )

        disallowed_cases = [
            ("Q001", "question_ml", "യൂണിറ്റ്‌ ലിങ്ക്ഡ്‌ ഇന്‍ഷ്വറന്‍സ്‌ പ്ലാനുകള്‍ (ULIPs) എന്താണ്?"),
            ("Q002", "question_ml", "അന്യായ പരിഹാര അതോറ്റികള്‍ (GRAs) എന്താണ്?"),
            ("Q003", "question_ml", "ഇന്‍ഷ്വറന്‍സ്‌ (Contracts of Adhesion) എന്താണ്?"),
            ("Q004", "question_ml", "ഇന്‍ഷ്വറന്‍സ്‌ (v) അല്ലെങ്കില്‍ V എന്താണ്?"),
            ("Q005", "question_ml", "ഇന്‍ഷ്വറന്‍സ്‌ a: ഒന്ന് എന്താണ്?"),
            ("Q006", "question_ml", "ഇന്‍ഷ്വറന്‍സ്‌ രേഖാ+E343 മൂലം എന്താണ്?"),
        ]
        for qid, field, text in disallowed_cases:
            anomalies = check_text_anomalies(text, field, check_short=True, qid=qid)
            self.assertTrue(anomalies, f"Expected anomaly for {qid}: {text}")

    def test_corrected_dataset_passes_validation(self) -> None:
        corrected_path = Path("data/questions.corrected.json")
        if not corrected_path.exists():
            self.skipTest("data/questions.corrected.json not present")
        questions = json.loads(corrected_path.read_text(encoding="utf-8"))
        res = validate_questions(questions, expected_total=280)
        self.assertTrue(res["valid"], res["errors"])
        self.assertEqual(res["total"], 280)
        self.assertEqual(res["missing_numbers"], [])
        self.assertEqual(res["duplicate_numbers"], [])


if __name__ == "__main__":
    unittest.main()

