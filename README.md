# CBT Exam Prototype

A small vanilla HTML/CSS/JavaScript CBT prototype. Open `index.html` with VS Code Live Server.

## Included
- Start-instructions modal
- Fullscreen request before the exam UI is revealed
- LocalStorage question bank (seeded with sample questions)
- Multiple-choice answers and question navigation
- 30-minute timer
- Attempt termination on fullscreen exit, hidden tab/page, or window blur
- Results screen

## Question format

The question bank is stored under `cbt-question-bank-v1` in LocalStorage as a JSON array:

```json
[
  {
    "id": 1,
    "question": "What is the SI unit of force?",
    "options": ["Joule", "Newton", "Watt", "Pascal"],
    "answer": 1
  }
]
```

`answer` is a zero-based option index. For example, `1` means the second option.

To edit the sample bank, open DevTools > Application/Storage > Local Storage, edit the `cbt-question-bank-v1` value, then reload.

## Important browser limitation

This is a learning prototype, not a secure proctoring system. Browsers do not expose a universal event for every OS overlay or system-level focus change. `blur`, `visibilitychange`, and `fullscreenchange` can also behave differently across browsers and devices. A focus change may sometimes be caused by browser UI or system UI, not deliberate tab switching.

The prototype intentionally treats a detected `blur` as termination, as requested. Test in the target browser/device because strict focus rules can cause false positives.
