# Phase 1 Extraction & Review Report

- **Source PDF:** `/home/irfan/Downloads/IRDA QUESTION BANK MALAYALAM.pdf`
- **Extraction method:** Text layer detected (`has_text_layer=true`), but Malayalam `ToUnicode` glyph mapping in the Excel-exported PDF is corrupted (29 broken vowel/consonant clusters in pages 1-3). All 61 pages were rendered at **300 DPI** (`data/pages/page-01.png` .. `page-61.png`) and OCR'd cell-by-cell using Tesseract (`mal` language pack; `eng` digit whitelist for `S. No.` and `Correct Alternative`).
- **Answer key source:** `answer_key` for all 280 questions (from the `Correct Alternative` column next to each question). `explanation_ml` is currently empty because the source PDF provides no explanations.

## Validation Summary

- **Validation status:** PASS
- **Total questions:** 280 (expected 280)
- **Missing question numbers:** None
- **Extra question numbers:** None
- **Duplicate question numbers:** None
- **High confidence:** 156
- **Medium confidence:** 108
- **Low confidence:** 16
- **Needs review:** 124

## Flagged Questions (`needs_review: true`)

| ID | Page | Image | Confidence | Reason |
| --- | ---: | --- | --- | --- |
| Q001 | 1 | `data/pages/page-01.png` | medium | moderate mean OCR confidence (78.9%) |
| Q005 | 1 | `data/pages/page-01.png` | medium | moderate mean OCR confidence (79.6%) |
| Q007 | 2 | `data/pages/page-02.png` | medium | question_ml has suspicious OCR symbols: \|॥; options.a has suspicious OCR symbols: \|; options.b has suspicious OCR symbols: ॥; options.c has suspicious OCR symbols: [॥; options.d has suspicious OCR symbols: ॥; moderate mean OCR confidence (73.9%) |
| Q009 | 2 | `data/pages/page-02.png` | medium | moderate mean OCR confidence (79.7%) |
| Q010 | 3 | `data/pages/page-03.png` | medium | moderate mean OCR confidence (74.5%); 3 very-low-confidence OCR tokens (പ്രസവവും, നഗണനക, വകുപ്പ്‌) |
| Q011 | 3 | `data/pages/page-03.png` | medium | moderate mean OCR confidence (79.7%); 3 very-low-confidence OCR tokens (ക്ശ്തെയിം, പ്രസവവും, ബന്ധപ്പെട്ട) |
| Q012 | 3 | `data/pages/page-03.png` | medium | moderate mean OCR confidence (78.5%) |
| Q013 | 3 | `data/pages/page-03.png` | medium | options.c contains Malayalam-digit OCR artifact; 7 very-low-confidence OCR tokens (ന്‍, ധികാര, പ്പെട്ട, ികാര) |
| Q015 | 4 | `data/pages/page-04.png` | medium | moderate mean OCR confidence (78.7%) |
| Q016 | 4 | `data/pages/page-04.png` | medium | options.b has suspicious OCR symbols: [; options.d has suspicious OCR symbols: ]; moderate mean OCR confidence (79.5%) |
| Q017 | 4 | `data/pages/page-04.png` | medium | options.d contains Malayalam-digit OCR artifact |
| Q021 | 5 | `data/pages/page-05.png` | medium | options.b has suspicious OCR symbols: []; moderate mean OCR confidence (77.0%) |
| Q023 | 5 | `data/pages/page-05.png` | medium | moderate mean OCR confidence (76.8%) |
| Q026 | 6 | `data/pages/page-06.png` | medium | options.b has suspicious OCR symbols: ॥ |
| Q030 | 7 | `data/pages/page-07.png` | medium | moderate mean OCR confidence (77.4%) |
| Q031 | 7 | `data/pages/page-07.png` | low | low mean OCR confidence (68.6%) |
| Q034 | 8 | `data/pages/page-08.png` | low | low mean OCR confidence (67.9%); 3 very-low-confidence OCR tokens (ബന്ധപ്പെട്ട, സ്റ്ണ്ട, ആര്‍ട്ടിസ്റ്റ്‌) |
| Q036 | 8 | `data/pages/page-08.png` | low | low mean OCR confidence (70.0%) |
| Q039 | 9 | `data/pages/page-09.png` | medium | 4 very-low-confidence OCR tokens (ആരോഗ്യ, വാനായ്യ,, ഇന്‍ക്ലറന്‍സ്‌, ടീസ്‌) |
| Q041 | 10 | `data/pages/page-10.png` | medium | 4 very-low-confidence OCR tokens (റിസ്കുകളു, റിസ്കുകളു, ിരിമാനി, മിസ്‌) |
| Q043 | 10 | `data/pages/page-10.png` | medium | 4 very-low-confidence OCR tokens (്വിതങ്ങള്‍, ്പിതങ്ങ, ്വിതങ്ങ, പ്പെടുന്ന) |
| Q044 | 11 | `data/pages/page-11.png` | medium | 5 very-low-confidence OCR tokens (ജീവിതവുമായി”, ജ്വിതങ്ങള്‍, ്വിതങ്ങ, പ്പെടുന്ന) |
| Q046 | 12 | `data/pages/page-12.png` | low | question_ml has suspicious OCR symbols: ।; low mean OCR confidence (71.4%); 4 very-low-confidence OCR tokens (കാലാവധി, ।യിലുടനീളം, ക്ശസെയിം, ക്ശ്തെയിം) |
| Q054 | 14 | `data/pages/page-14.png` | medium | 3 very-low-confidence OCR tokens (പോട്ലിസി, ശ്ര, മുല്യം) |
| Q056 | 14 | `data/pages/page-14.png` | medium | options.b contains Malayalam-digit OCR artifact |
| Q057 | 14 | `data/pages/page-14.png` | medium | moderate mean OCR confidence (79.7%) |
| Q059 | 15 | `data/pages/page-15.png` | medium | moderate mean OCR confidence (75.3%); 3 very-low-confidence OCR tokens (കലയ, ക്ശസെയിം, ക്ശ്തെയിം) |
| Q060 | 15 | `data/pages/page-15.png` | medium | moderate mean OCR confidence (75.1%) |
| Q061 | 15 | `data/pages/page-15.png` | low | low mean OCR confidence (70.8%) |
| Q062 | 15 | `data/pages/page-15.png` | medium | options.d has suspicious OCR symbols: []; moderate mean OCR confidence (77.5%) |
| Q063 | 16 | `data/pages/page-16.png` | medium | options.d has suspicious OCR symbols: []; moderate mean OCR confidence (77.0%) |
| Q064 | 16 | `data/pages/page-16.png` | medium | options.d has suspicious OCR symbols: []; moderate mean OCR confidence (77.0%) |
| Q065 | 16 | `data/pages/page-16.png` | medium | moderate mean OCR confidence (79.2%); 3 very-low-confidence OCR tokens (നല്‍, ഷിയത്‌, ക്ശസെയിം) |
| Q071 | 18 | `data/pages/page-18.png` | medium | question_ml contains Malayalam-digit OCR artifact; moderate mean OCR confidence (73.7%) |
| Q075 | 19 | `data/pages/page-19.png` | medium | question_ml has suspicious OCR symbols: \|; options.a has suspicious OCR symbols: \|; options.b has suspicious OCR symbols: ॥; options.c has suspicious OCR symbols: [; options.d has suspicious OCR symbols: ] |
| Q080 | 20 | `data/pages/page-20.png` | medium | moderate mean OCR confidence (75.5%) |
| Q083 | 20 | `data/pages/page-20.png` | medium | question_ml contains Malayalam-digit OCR artifact; 4 very-low-confidence OCR tokens (തഒ൭, വിിനായി, പടുത്തു., ഫഎടുക്കുന്ന) |
| Q085 | 21 | `data/pages/page-21.png` | medium | options.a contains Malayalam-digit OCR artifact |
| Q086 | 21 | `data/pages/page-21.png` | medium | 4 very-low-confidence OCR tokens (യച്ച, ഫണ്ട്‌, സ്‌, ആര്‍ഡി) |
| Q087 | 22 | `data/pages/page-22.png` | medium | options.a contains Malayalam-digit OCR artifact; moderate mean OCR confidence (77.0%) |
| Q094 | 24 | `data/pages/page-24.png` | medium | options.d has suspicious OCR symbols: ॥; moderate mean OCR confidence (78.7%) |
| Q095 | 24 | `data/pages/page-24.png` | medium | moderate mean OCR confidence (78.1%) |
| Q097 | 25 | `data/pages/page-25.png` | medium | moderate mean OCR confidence (75.8%) |
| Q098 | 25 | `data/pages/page-25.png` | medium | options.c has suspicious OCR symbols: ॥; moderate mean OCR confidence (77.3%) |
| Q099 | 25 | `data/pages/page-25.png` | medium | moderate mean OCR confidence (74.6%); 3 very-low-confidence OCR tokens (ചെയ്യാൻ, സ്‌ക്രീനിംഗ്‌, റിംഗ്‌) |
| Q102 | 26 | `data/pages/page-26.png` | medium | moderate mean OCR confidence (78.5%) |
| Q103 | 26 | `data/pages/page-26.png` | medium | options.d contains Malayalam-digit OCR artifact |
| Q104 | 26 | `data/pages/page-26.png` | medium | options.b contains Malayalam-digit OCR artifact |
| Q105 | 26 | `data/pages/page-26.png` | low | options.d has suspicious OCR symbols: [; low mean OCR confidence (54.2%) |
| Q110 | 27 | `data/pages/page-27.png` | medium | options.a has suspicious OCR symbols: []; options.d has suspicious OCR symbols: [ |
| Q111 | 27 | `data/pages/page-27.png` | medium | options.a has suspicious OCR symbols: [] |
| Q112 | 27 | `data/pages/page-27.png` | medium | moderate mean OCR confidence (74.6%) |
| Q113 | 28 | `data/pages/page-28.png` | medium | moderate mean OCR confidence (77.1%) |
| Q114 | 28 | `data/pages/page-28.png` | medium | options.a has suspicious OCR symbols: []; moderate mean OCR confidence (75.0%) |
| Q116 | 28 | `data/pages/page-28.png` | medium | options.a has suspicious OCR symbols: [] |
| Q120 | 29 | `data/pages/page-29.png` | medium | options.b contains Malayalam-digit OCR artifact |
| Q121 | 29 | `data/pages/page-29.png` | medium | options.b contains Malayalam-digit OCR artifact |
| Q123 | 30 | `data/pages/page-30.png` | medium | moderate mean OCR confidence (77.4%) |
| Q124 | 30 | `data/pages/page-30.png` | medium | options.a has suspicious OCR symbols: []; moderate mean OCR confidence (78.2%) |
| Q125 | 30 | `data/pages/page-30.png` | medium | options.a has suspicious OCR symbols: [] |
| Q128 | 30 | `data/pages/page-30.png` | medium | moderate mean OCR confidence (72.6%) |
| Q130 | 31 | `data/pages/page-31.png` | medium | options.b contains Malayalam-digit OCR artifact; moderate mean OCR confidence (74.9%) |
| Q131 | 31 | `data/pages/page-31.png` | low | question_ml shorter than 10 chars (7 chars); question_ml contains Malayalam-digit OCR artifact; source PDF cell contains Excel formula error '#NAME?' |
| Q132 | 31 | `data/pages/page-31.png` | medium | options.d has suspicious OCR symbols: ॥ |
| Q133 | 31 | `data/pages/page-31.png` | medium | options.d has suspicious OCR symbols: ॥; moderate mean OCR confidence (72.3%); 3 very-low-confidence OCR tokens (()ഉം, (ഉം, 0)ഉം) |
| Q134 | 32 | `data/pages/page-32.png` | medium | options.c contains Malayalam-digit OCR artifact |
| Q135 | 32 | `data/pages/page-32.png` | low | options.d has suspicious OCR symbols: ॥; options.b contains Malayalam-digit OCR artifact; low mean OCR confidence (67.3%); 3 very-low-confidence OCR tokens (റൂളിന്‍്റെ, (ഉം, 0)ഉം) |
| Q136 | 32 | `data/pages/page-32.png` | low | options.d has suspicious OCR symbols: ॥; low mean OCR confidence (64.2%); 3 very-low-confidence OCR tokens (()ഉം, (ഉം, 0)ഉം) |
| Q137 | 33 | `data/pages/page-33.png` | low | options.b has suspicious OCR symbols: ॥; question_ml contains Malayalam-digit OCR artifact; options.d contains Malayalam-digit OCR artifact; low mean OCR confidence (63.8%); 4 very-low-confidence OCR tokens (()ഉം, ()ഉം, 0)ഉം, (0)ഉം) |
| Q138 | 33 | `data/pages/page-33.png` | medium | options.b contains Malayalam-digit OCR artifact |
| Q140 | 33 | `data/pages/page-33.png` | medium | options.c contains Malayalam-digit OCR artifact |
| Q141 | 33 | `data/pages/page-33.png` | medium | moderate mean OCR confidence (76.5%) |
| Q143 | 34 | `data/pages/page-34.png` | medium | 3 very-low-confidence OCR tokens (കൊടുത്തിരിക്കുന്നതില്*ദ, സില്‍, ര്‍ര്തുക) |
| Q146 | 34 | `data/pages/page-34.png` | medium | options.d has suspicious OCR symbols: ]; moderate mean OCR confidence (79.4%) |
| Q148 | 35 | `data/pages/page-35.png` | medium | question_ml has suspicious OCR symbols: ]; moderate mean OCR confidence (78.9%) |
| Q149 | 35 | `data/pages/page-35.png` | medium | options.b has suspicious OCR symbols: [ |
| Q150 | 35 | `data/pages/page-35.png` | medium | options.c contains Malayalam-digit OCR artifact |
| Q152 | 36 | `data/pages/page-36.png` | medium | moderate mean OCR confidence (76.7%); 8 very-low-confidence OCR tokens (അഗഡ്വൈസറോട്‌, ഇന്‍ഷ്വറന്‍സി, ന്റെ, ഇന്‍ഷ്വറന്‍സി) |
| Q158 | 36 | `data/pages/page-36.png` | medium | moderate mean OCR confidence (79.3%) |
| Q160 | 37 | `data/pages/page-37.png` | medium | moderate mean OCR confidence (78.9%) |
| Q161 | 37 | `data/pages/page-37.png` | medium | moderate mean OCR confidence (78.5%) |
| Q162 | 38 | `data/pages/page-38.png` | medium | moderate mean OCR confidence (79.6%) |
| Q163 | 38 | `data/pages/page-38.png` | medium | question_ml contains Malayalam-digit OCR artifact; moderate mean OCR confidence (77.7%) |
| Q164 | 38 | `data/pages/page-38.png` | medium | moderate mean OCR confidence (77.9%) |
| Q165 | 38 | `data/pages/page-38.png` | medium | options.b contains Malayalam-digit OCR artifact |
| Q166 | 39 | `data/pages/page-39.png` | medium | question_ml contains Malayalam-digit OCR artifact; moderate mean OCR confidence (75.7%) |
| Q168 | 39 | `data/pages/page-39.png` | medium | moderate mean OCR confidence (77.6%) |
| Q174 | 40 | `data/pages/page-40.png` | medium | moderate mean OCR confidence (76.8%); 5 very-low-confidence OCR tokens (വാഗ്വാദത്ത, ന്‍റെ, അഷ്വറ, ള്‍) |
| Q175 | 40 | `data/pages/page-40.png` | medium | 3 very-low-confidence OCR tokens (ഒരെയ്ണം, ജം,, കല്യ) |
| Q181 | 42 | `data/pages/page-42.png` | medium | question_ml has suspicious OCR symbols: ] |
| Q183 | 42 | `data/pages/page-42.png` | medium | question_ml has suspicious OCR symbols: ।॥; options.a has suspicious OCR symbols: \|; options.b has suspicious OCR symbols: ॥; options.c has suspicious OCR symbols: [; options.d has suspicious OCR symbols: [ |
| Q188 | 43 | `data/pages/page-43.png` | medium | moderate mean OCR confidence (79.1%) |
| Q189 | 43 | `data/pages/page-43.png` | medium | options.a has suspicious OCR symbols: [; moderate mean OCR confidence (73.5%); 4 very-low-confidence OCR tokens (ര്ക്ഷേപ, ക്ഷേപ, ര്ക്ഷേപ, ര്ക്ഷേപ) |
| Q192 | 44 | `data/pages/page-44.png` | medium | moderate mean OCR confidence (72.7%) |
| Q203 | 46 | `data/pages/page-46.png` | medium | question_ml has suspicious OCR symbols: ॥; options.a has suspicious OCR symbols: \|; options.b has suspicious OCR symbols: ॥; options.c has suspicious OCR symbols: ॥; options.d has suspicious OCR symbols: ॥; moderate mean OCR confidence (73.4%) |
| Q206 | 46 | `data/pages/page-46.png` | medium | options.c contains Malayalam-digit OCR artifact; moderate mean OCR confidence (75.7%) |
| Q210 | 47 | `data/pages/page-47.png` | low | low mean OCR confidence (67.2%); 3 very-low-confidence OCR tokens (ന്ത, ലൈഫ്‌, വ്മെന്റ്‌) |
| Q211 | 47 | `data/pages/page-47.png` | medium | moderate mean OCR confidence (79.7%) |
| Q214 | 48 | `data/pages/page-48.png` | medium | question_ml has suspicious OCR symbols: [; moderate mean OCR confidence (75.4%) |
| Q218 | 48 | `data/pages/page-48.png` | medium | question_ml has suspicious OCR symbols: [ |
| Q219 | 49 | `data/pages/page-49.png` | medium | options.a has suspicious OCR symbols: []; options.d contains Malayalam-digit OCR artifact |
| Q220 | 49 | `data/pages/page-49.png` | medium | question_ml contains Malayalam-digit OCR artifact |
| Q227 | 50 | `data/pages/page-50.png` | medium | moderate mean OCR confidence (78.3%); 5 very-low-confidence OCR tokens (ധ്വ12), ത്തില്‍, ങ്ങള്‍, വ്്ഥട)) |
| Q230 | 51 | `data/pages/page-51.png` | medium | options.b has suspicious OCR symbols: [] |
| Q233 | 51 | `data/pages/page-51.png` | medium | options.a contains Malayalam-digit OCR artifact |
| Q234 | 51 | `data/pages/page-51.png` | low | low mean OCR confidence (66.8%) |
| Q236 | 52 | `data/pages/page-52.png` | medium | moderate mean OCR confidence (79.6%) |
| Q242 | 53 | `data/pages/page-53.png` | medium | moderate mean OCR confidence (79.8%) |
| Q244 | 53 | `data/pages/page-53.png` | medium | moderate mean OCR confidence (77.7%) |
| Q247 | 54 | `data/pages/page-54.png` | medium | 3 very-low-confidence OCR tokens (സ്റ്്േറ്റുമെന്റു, ഓഫീസറും, ഓഫീസറും) |
| Q248 | 54 | `data/pages/page-54.png` | medium | moderate mean OCR confidence (73.2%) |
| Q250 | 55 | `data/pages/page-55.png` | medium | moderate mean OCR confidence (77.4%) |
| Q251 | 55 | `data/pages/page-55.png` | low | question_ml has suspicious OCR symbols: \|॥; options.a has suspicious OCR symbols: ॥; options.c has suspicious OCR symbols: [; low mean OCR confidence (46.2%) |
| Q256 | 56 | `data/pages/page-56.png` | medium | question_ml contains Malayalam-digit OCR artifact |
| Q263 | 58 | `data/pages/page-58.png` | medium | moderate mean OCR confidence (75.0%) |
| Q264 | 58 | `data/pages/page-58.png` | medium | moderate mean OCR confidence (77.3%) |
| Q266 | 58 | `data/pages/page-58.png` | low | low mean OCR confidence (71.6%) |
| Q268 | 58 | `data/pages/page-58.png` | medium | options.c contains Malayalam-digit OCR artifact; moderate mean OCR confidence (78.4%); 3 very-low-confidence OCR tokens (----....---, ിവണിയിലേക്ക്‌, ല്ലാത്തത്‌,) |
| Q269 | 59 | `data/pages/page-59.png` | medium | moderate mean OCR confidence (77.0%) |
| Q273 | 59 | `data/pages/page-59.png` | low | question_ml has suspicious OCR symbols: \|॥; options.a shorter than 2 chars (1 chars); options.c has suspicious OCR symbols: ॥; options.d has suspicious OCR symbols: ]; question_ml contains Malayalam-digit OCR artifact; options.b contains Malayalam-digit OCR artifact; low mean OCR confidence (59.3%) |
| Q274 | 60 | `data/pages/page-60.png` | medium | moderate mean OCR confidence (72.7%) |
| Q276 | 60 | `data/pages/page-60.png` | low | question_ml has suspicious OCR symbols: ॥; options.a has suspicious OCR symbols: \|; options.b has suspicious OCR symbols: ॥; options.c has suspicious OCR symbols: ॥; options.d has suspicious OCR symbols: ॥; question_ml truncated at page 60 bottom in source PDF; moderate mean OCR confidence (73.2%) |
| Q278 | 61 | `data/pages/page-61.png` | medium | moderate mean OCR confidence (78.5%) |
| Q280 | 61 | `data/pages/page-61.png` | medium | question_ml has suspicious OCR symbols: [ |
