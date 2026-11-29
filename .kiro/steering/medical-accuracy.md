---
inclusion: fileMatch
fileMatchPattern: "src/data/**"
---

# Medical and historical accuracy (all game content)

Monster Clinic teaches real human physiology and a real piece of medical history. Accuracy beats humour.

## Hard rules

1. Fact cards describe **real human physiology** in plain language, max 3 short sentences.
2. Every fact card and the John Snow history card has a `source` (organisation + URL) from: NHS, MedlinePlus (NIH), CDC, WHO, Mayo Clinic, Cleveland Clinic, a peer-reviewed review, or for history a museum/university page. No blogs, forums or AI-generated pages. Never invent a URL: use `"TODO"` with `needsReview: true`.
3. Reference ranges (do not invent others):
   - Adult resting heart rate about 60–100 BPM. Fast > 100, slow < 60.
   - Body temperature about 37 °C (98.6 °F). Fever about 38 °C (100.4 °F) or higher. Hypothermia below 35 °C (95 °F).
4. Findings must fit the diagnosis (e.g. anemia: normal X-ray, faster heart, small pale red cells).
5. Every case needs at least two clues that genuinely support the correct diagnosis, and at least one of them must be a tool finding.
6. Dialogue clues may mislead, but must never be medically false.
7. No treatment instructions a player could act on (no medicines, no doses). Describe how the body heals or what doctors generally do.
8. No frightening wording ("deadly", "fatal", "dying").
9. Story links must not overclaim. Say "less sunlight means the skin makes less vitamin D, and vitamin D helps keep bones strong" — never "the fog caused osteoporosis in 40 days".
10. When unsure, set `needsReview: true` instead of guessing.

## History card (Town Report)

- Dr John Snow mapped cholera cases during the 1854 outbreak in Soho, London, and linked them to one water pump on Broad Street. The pump's handle was removed. Keep to these facts.

## Wording

- Medical term once, then explain it: "osteoporosis (bones that have become thin and porous)".
