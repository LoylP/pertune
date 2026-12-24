# data.json

`T` below is one text in every language of the page, with the same meaning and the same numbers: `{"vi": "...", "en": "..."}`. A number after it is the most letters it may have. The check lets through somewhat longer lists than asked for here; keep to these.

```
{
  "day": "2026-01-02",
  "by": "your model name",
  "languages": ["vi", "en"],       one or two of vi en ja ko zh fr de es, the main one first
  "news": [News],                  1 to 40
  "fields": [Field],               1 to 5
  "boards": [Board]                1 to 7
}
```

## News

```
{
  "kind": "model | tool | guide | study | business | safety | policy | view",
  "title": T 60,                   what happened, in plain words
  "line": T 110,                   one sentence more
  "value": T 200,                  what the user gains from knowing it
  "points": [T 220, T, T],         exactly 3; put ** around one or two key phrases in each
  "hook": "9 billion",             at most 16 letters, in the main language: the number or word to remember
  "hook_note": "...",              at most 80: what the hook is
  "facts": [{"name": "Who", "value": "Demo Lab"}],     2 to 5, main language
  "keywords": ["Demo Lab"],        1 to 6 names that appear in the texts; they get marked
  "match": "",                     the word the user asked to follow that this is about, or empty
  "source": "Demo Lab",
  "link": "https://...",
  "published": "2026-01-02"        add T09:30 only when the page gives the time
}
```

## Field

Order the problems by value to the user.

```
{
  "id": "accounting",              small letters, digits and -
  "name": T 40,
  "color": "model | tool | guide | study | business | safety | policy | view",      only a color
  "verdict": T 200,                where AI helps most here, and where it is still weak
  "words": ["invoice"],            3 to 8 English words that mark news of this field
  "problems": [{                   1 to 12
    "id": "match-invoices",
    "ready": "now | try | wait",   now: measured and useful. try: first results only. wait: weak or not measured
    "title": T 60,                 the work to be done, not the name of a tool
    "about": T 200,
    "hook": T 24,                  the number or phrase to remember
    "hook_note": T 110,            what that number is, and where it was measured
    "advice": T 220,               what someone in this field should do about it
    "good": [T 160],               1 to 3 things AI does well here
    "careful": [T 160],            1 to 3 places where it goes wrong
    "ways": [{                     1 to 3
      "title": T 60,
      "when": T 110,
      "steps": [T 220],            3 steps the user can do today
      "tools": [{"name": "...", "note": T 110}],       0 to 4: what it is for, paid or open source
      "skill": "general | chat | webdev | agent | vision | document | search",
      "evidence": [{               1 to 4
        "level": "independent | project | vendor | none",
        "says": T 220,             what was measured, with the number
        "source": "...", "date": "2025-07", "link": "https://..."
      }]
    }]
  }]
}
```

- `skill` is the kind of model the work needs. The page looks up the strongest ones in the board with that id.
- `level`: `independent` when those who measured do not sell it and looked at several places; `project` when it was one project, one company or a small group; a study on several public datasets by people who sell nothing is `independent`; `vendor` when the seller measured it; `none` when nobody did. With `none`, leave source, date and link empty.
- `ready` can be `now` only with evidence of level `independent` or `project`.
- `date` is as exact as the page: `2025`, `2025-07` or `2025-07-30`.

## Board

Use each id at most once: general, chat, webdev, agent, vision, document, search. The page has the titles. Leave a board out when you could not open one.

```
{
  "id": "general",
  "source": "name of the leaderboard",
  "page": "https://...",
  "published": "2026-01-01",       or empty when the page does not say
  "ranked": [{"model": "...", "organization": "...", "score": 150}]      3 to 10, best first
}
```

# How to write

- Short, plain words that someone outside technology understands. No hype, no jargon.
- Say what changed or what it does. Keep names, numbers and units exactly as in the source.
