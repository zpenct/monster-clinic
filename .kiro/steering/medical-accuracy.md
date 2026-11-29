---
inclusion: fileMatch
fileMatchPattern: "src/data/**"
---

# Medical accuracy rules (apply to all case data)

Monster Clinic teaches real human physiology to children. Accuracy matters more than humour.

## Hard rules

1. Every fact card describes **real human physiology** in plain language, max 3 short sentences.
2. Every case has a `source` with an organisation name and a URL from a reputable health source: NHS, MedlinePlus (NIH), CDC, WHO, Mayo Clinic, Cleveland Clinic, or a peer-reviewed review. No blogs, no forums, no AI-generated pages.
3. Do not invent numbers. Use these reference ranges:
   - Normal adult resting heart rate: about 60–100 beats per minute.
   - Normal body temperature: about 37 °C (98.6 °F). Fever: about 38 °C (100.4 °F) or higher. Hypothermia: below 35 °C (95 °F).
4. Findings must be consistent with the diagnosis. Example: anemia → normal X-ray, faster heart rate, red cells smaller and paler.
5. Each case must be solvable from at least one tool finding that is abnormal and points uniquely to the correct diagnosis among its options.
6. No treatment instructions that a child could act on (no medicines, no doses). Describe how the body heals or what doctors generally do ("a cast keeps the bone still while it heals").
7. Avoid frightening wording: no "deadly", "fatal", "dying".
8. When unsure whether a statement is accurate, flag it with `"needsReview": true` instead of guessing.

## Wording style

- Write for a 10-year-old: "Red blood cells carry oxygen around your body."
- Use the medical term once, then explain it: "osteoporosis (bones that have become thin and porous)".
