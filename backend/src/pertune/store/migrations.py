"""Numbered schema steps. Never edit a released step; add a new one."""

type Migration = tuple[str, ...]

MIGRATIONS: tuple[Migration, ...] = (
    ("CREATE TABLE settings (name TEXT PRIMARY KEY, value TEXT NOT NULL) STRICT",),
    (
        """CREATE TABLE providers (
            id TEXT PRIMARY KEY,
            kind TEXT NOT NULL,
            base_url TEXT NOT NULL,
            enabled INTEGER NOT NULL DEFAULT 1,
            has_key INTEGER NOT NULL DEFAULT 0,
            free INTEGER NOT NULL DEFAULT 0
        ) STRICT""",
        # Prices are millionths of a US dollar per million tokens.
        """CREATE TABLE declared_prices (
            provider_id TEXT NOT NULL REFERENCES providers (id) ON DELETE CASCADE,
            model TEXT NOT NULL,
            input INTEGER NOT NULL CHECK (input >= 0),
            output INTEGER NOT NULL CHECK (output >= 0),
            PRIMARY KEY (provider_id, model)
        ) STRICT""",
        # Costs are millionths of a US dollar. A pending call holds its highest cost.
        """CREATE TABLE llm_calls (
            id INTEGER PRIMARY KEY,
            started_at TEXT NOT NULL,
            month TEXT NOT NULL,
            provider_kind TEXT NOT NULL,
            model TEXT NOT NULL,
            label TEXT NOT NULL,
            outcome TEXT NOT NULL,
            cost INTEGER NOT NULL,
            estimated INTEGER NOT NULL,
            input_tokens INTEGER,
            output_tokens INTEGER
        ) STRICT""",
        "CREATE INDEX llm_calls_month ON llm_calls (month)",
    ),
    (
        "ALTER TABLE llm_calls ADD COLUMN purpose TEXT NOT NULL DEFAULT 'try'",
        # Whether anything was sent to the provider, or Pertune stopped the call itself.
        "ALTER TABLE llm_calls ADD COLUMN sent INTEGER NOT NULL DEFAULT 1",
        """UPDATE llm_calls SET sent = 0 WHERE cost = 0 AND outcome IN ('ai-off', 'provider-off',
           'label-refused', 'price-unknown', 'over-limit', 'key-missing',
           'key-store-unavailable')""",
    ),
    (
        # Which entry of the provider list it came from, and what the user calls it.
        "ALTER TABLE providers ADD COLUMN catalog TEXT NOT NULL DEFAULT 'custom'",
        "ALTER TABLE providers ADD COLUMN name TEXT NOT NULL DEFAULT ''",
        # When its models were last asked for, and what went wrong then.
        "ALTER TABLE providers ADD COLUMN loaded_at REAL",
        "ALTER TABLE providers ADD COLUMN problem TEXT",
        """UPDATE providers SET catalog = kind, name = CASE kind WHEN 'gemini' THEN 'Gemini'
           WHEN 'openrouter' THEN 'OpenRouter' WHEN 'ollama' THEN 'Ollama' ELSE base_url END""",
        # The log keeps the name, so it stays readable after a provider is removed.
        "ALTER TABLE llm_calls ADD COLUMN provider_name TEXT NOT NULL DEFAULT ''",
        """UPDATE llm_calls SET provider_name = CASE provider_kind WHEN 'gemini' THEN 'Gemini'
           WHEN 'openrouter' THEN 'OpenRouter' WHEN 'ollama' THEN 'Ollama'
           ELSE 'Địa chỉ tuỳ chỉnh' END""",
        """CREATE TABLE models (
            provider_id TEXT NOT NULL REFERENCES providers (id) ON DELETE CASCADE,
            model TEXT NOT NULL,
            name TEXT NOT NULL,
            input INTEGER,
            output INTEGER,
            on_this_machine INTEGER NOT NULL,
            PRIMARY KEY (provider_id, model)
        ) STRICT""",
        # Only what the user turned off, so new models are on by themselves.
        """CREATE TABLE models_off (
            provider_id TEXT NOT NULL REFERENCES providers (id) ON DELETE CASCADE,
            model TEXT NOT NULL,
            PRIMARY KEY (provider_id, model)
        ) STRICT""",
        """CREATE TABLE reference_prices (
            source TEXT NOT NULL,
            model TEXT NOT NULL,
            input INTEGER,
            output INTEGER,
            writes_text INTEGER NOT NULL,
            PRIMARY KEY (source, model)
        ) STRICT""",
    ),
    (
        # Sources Pertune ships with, and the user's own ones. The own ones are private.
        """CREATE TABLE sources (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            url TEXT NOT NULL,
            kind TEXT NOT NULL,
            own INTEGER NOT NULL,
            enabled INTEGER NOT NULL,
            words TEXT NOT NULL,
            etag TEXT,
            modified TEXT,
            checked_at REAL,
            problem TEXT
        ) STRICT""",
        # `same` is equal for two links to one article. Times are seconds since 1970.
        """CREATE TABLE news (
            id INTEGER PRIMARY KEY,
            same TEXT NOT NULL UNIQUE,
            link TEXT NOT NULL,
            title TEXT NOT NULL,
            excerpt TEXT NOT NULL,
            published_at REAL NOT NULL,
            dated INTEGER NOT NULL,
            label TEXT NOT NULL
        ) STRICT""",
        "CREATE INDEX news_published ON news (published_at)",
        """CREATE TABLE news_sources (
            news_id INTEGER NOT NULL REFERENCES news (id) ON DELETE CASCADE,
            source_id TEXT NOT NULL REFERENCES sources (id) ON DELETE CASCADE,
            PRIMARY KEY (news_id, source_id)
        ) STRICT""",
        "CREATE INDEX news_sources_source ON news_sources (source_id)",
        """CREATE TABLE boards (
            id TEXT PRIMARY KEY,
            published TEXT,
            fetched_at REAL,
            problem TEXT,
            ranked TEXT NOT NULL
        ) STRICT""",
        """CREATE TABLE runs (
            id INTEGER PRIMARY KEY,
            pipeline TEXT NOT NULL,
            started_at REAL NOT NULL,
            ended_at REAL,
            outcome TEXT NOT NULL,
            total INTEGER NOT NULL DEFAULT 0,
            failed INTEGER NOT NULL DEFAULT 0,
            added INTEGER NOT NULL DEFAULT 0
        ) STRICT""",
    ),
    (
        # Whether the article came from a source of Pertune with its original words. Other
        # articles say something about the user, and so do those from before this step.
        "ALTER TABLE news_sources ADD COLUMN shareable INTEGER NOT NULL DEFAULT 0",
        # Ask for everything again, so recent articles get their mark.
        "UPDATE sources SET etag = NULL, modified = NULL",
    ),
    (
        # The longer text some feeds carry, for writing cards. Never exported.
        "ALTER TABLE news ADD COLUMN body TEXT NOT NULL DEFAULT ''",
        "UPDATE sources SET etag = NULL, modified = NULL",
        # What the user told Pertune about themselves, as JSON. Private.
        """CREATE TABLE profile (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            content TEXT NOT NULL
        ) STRICT""",
        # Cards as they were shown, so they outlive the news. Times are what the user did. Private.
        """CREATE TABLE cards (
            id INTEGER PRIMARY KEY,
            day TEXT NOT NULL,
            place INTEGER NOT NULL,
            keys TEXT NOT NULL,
            link TEXT NOT NULL,
            title TEXT NOT NULL,
            excerpt TEXT NOT NULL,
            sources TEXT NOT NULL,
            published_at REAL NOT NULL,
            dated INTEGER NOT NULL,
            need TEXT NOT NULL,
            why TEXT NOT NULL,
            detail TEXT NOT NULL,
            opened_at REAL,
            skipped_at REAL,
            followed_at REAL,
            briefed_at REAL,
            UNIQUE (day, place)
        ) STRICT""",
        # Made from public news only, the same for everyone. Without a title: tried, not usable.
        """CREATE TABLE written (
            key TEXT PRIMARY KEY,
            title TEXT,
            point TEXT,
            model TEXT NOT NULL,
            at REAL NOT NULL
        ) STRICT""",
        """CREATE TABLE stories (
            id INTEGER PRIMARY KEY,
            at REAL NOT NULL,
            model TEXT NOT NULL,
            content TEXT NOT NULL
        ) STRICT""",
        """CREATE TABLE ai_jobs (
            job TEXT PRIMARY KEY,
            enabled INTEGER NOT NULL DEFAULT 0,
            provider_id TEXT,
            model TEXT,
            last_at REAL,
            problem TEXT
        ) STRICT""",
        """CREATE TABLE grades (
            job TEXT NOT NULL,
            provider_id TEXT NOT NULL REFERENCES providers (id) ON DELETE CASCADE,
            model TEXT NOT NULL,
            content TEXT NOT NULL,
            PRIMARY KEY (job, provider_id, model)
        ) STRICT""",
    ),
    (
        # What the page of an article adds, read for every shareable one. Without `done` the site
        # could not be reached. Pictures are files, named so that nobody can guess them.
        """CREATE TABLE pages (
            key TEXT PRIMARY KEY,
            text TEXT NOT NULL,
            picture TEXT,
            done INTEGER NOT NULL,
            tries INTEGER NOT NULL
        ) STRICT""",
        # Everything the AI wrote besides title and point, as JSON.
        "ALTER TABLE written ADD COLUMN content TEXT NOT NULL DEFAULT '{}'",
        # Cards are more work now, so models have to prove themselves again.
        "DELETE FROM grades WHERE job = 'cards'",
        # Today was limited to five. Choose again on the day of the update: cards nobody touched
        # go, the others move to the day before.
        """DELETE FROM cards WHERE day = date('now', 'localtime') AND opened_at IS NULL
           AND skipped_at IS NULL AND followed_at IS NULL AND briefed_at IS NULL""",
        """UPDATE cards SET day = date(day, '-1 day'), place = place + 100
           WHERE day = date('now', 'localtime')""",
    ),
    (
        # Pertune no longer calls Claude Code. The log keeps what it did.
        """UPDATE ai_jobs SET enabled = 0, provider_id = NULL, model = NULL WHERE provider_id IN
           (SELECT id FROM providers WHERE kind = 'claude-code')""",
        "DELETE FROM providers WHERE kind = 'claude-code'",
        "UPDATE llm_calls SET provider_kind = 'custom' WHERE provider_kind = 'claude-code'",
        # Whether the model ran on this machine. For earlier calls, the best guess.
        "ALTER TABLE llm_calls ADD COLUMN local INTEGER NOT NULL DEFAULT 0",
        """UPDATE llm_calls SET local = 1 WHERE provider_kind = 'ollama' AND cost = 0
           AND model NOT LIKE '%cloud'""",
        # Cards come in two languages now, so models have to prove themselves again.
        "DELETE FROM grades WHERE job = 'cards'",
        # Opened by the user from the news page, not chosen by Pertune.
        "ALTER TABLE cards ADD COLUMN extra INTEGER NOT NULL DEFAULT 0",
        # What the user follows, and what an AI wrote about it. Private. A row with the id of a
        # field that Pertune ships with replaces it. The approval holds for these phrases and
        # this provider at this address with this model, and for nothing else.
        """CREATE TABLE fields (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            content TEXT,
            made TEXT NOT NULL,
            phrases TEXT NOT NULL DEFAULT '[]',
            links TEXT NOT NULL DEFAULT '[]',
            provider_id TEXT,
            base_url TEXT,
            model TEXT,
            auto INTEGER NOT NULL DEFAULT 0,
            wanted_at REAL,
            tried_at REAL,
            updated_at REAL,
            problem TEXT
        ) STRICT""",
        "CREATE TABLE hidden_fields (id TEXT PRIMARY KEY) STRICT",
        # With a copy, for when a later version of the field leaves the problem out.
        """CREATE TABLE saved_problems (
            field_id TEXT NOT NULL,
            problem_id TEXT NOT NULL,
            saved_at REAL NOT NULL,
            content TEXT NOT NULL,
            PRIMARY KEY (field_id, problem_id)
        ) STRICT""",
    ),
    (
        # From here on Pertune is about the user's work. Everything below is private. Nothing of
        # the news reader goes away. AUTOINCREMENT: an undone deletion gets its number back.
        """CREATE TABLE spaces (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL UNIQUE
        ) STRICT""",
        "INSERT INTO spaces (name) VALUES ('Công việc'), ('Học'), ('Cá nhân')",
        # The words of the user, never changed.
        """CREATE TABLE notes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            text TEXT NOT NULL,
            at REAL NOT NULL
        ) STRICT""",
        # Days are YYYY-MM-DD and hours are minutes after midnight, both on the user's clock.
        # `minutes` is NULL when the user did not say. `asked_on` is the last day on which
        # Pertune asked what to do with it because it was left over. `raw` is what was typed.
        """CREATE TABLE tasks (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            raw TEXT NOT NULL DEFAULT '',
            status TEXT NOT NULL DEFAULT 'todo',
            space_id INTEGER NOT NULL REFERENCES spaces (id),
            project TEXT NOT NULL DEFAULT '',
            parent_id INTEGER REFERENCES tasks (id),
            day TEXT,
            due TEXT,
            at INTEGER,
            part TEXT,
            minutes INTEGER,
            urgent INTEGER NOT NULL DEFAULT 0,
            person TEXT NOT NULL DEFAULT '',
            waiting_for TEXT NOT NULL DEFAULT '',
            ask_on TEXT,
            note_id INTEGER REFERENCES notes (id),
            note_start INTEGER,
            note_end INTEGER,
            link TEXT NOT NULL DEFAULT '',
            link_title TEXT NOT NULL DEFAULT '',
            created_at REAL NOT NULL,
            done_at REAL,
            asked_on TEXT
        ) STRICT""",
        "CREATE INDEX tasks_by_parent ON tasks (parent_id)",
        "CREATE INDEX tasks_by_note ON tasks (note_id)",
        # `reasons` holds codes and numbers, never sentences.
        """CREATE TABLE blocks (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            task_id INTEGER NOT NULL REFERENCES tasks (id),
            day TEXT NOT NULL,
            start INTEGER NOT NULL,
            minutes INTEGER NOT NULL,
            accepted INTEGER NOT NULL,
            reasons TEXT NOT NULL
        ) STRICT""",
        "CREATE INDEX blocks_by_day ON blocks (day)",
        "CREATE INDEX blocks_by_task ON blocks (task_id)",
        # Every week, except on the days in `skipped`. Monday is 0.
        """CREATE TABLE fixed_blocks (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            weekday INTEGER NOT NULL,
            start INTEGER NOT NULL,
            minutes INTEGER NOT NULL,
            skipped TEXT NOT NULL DEFAULT '[]'
        ) STRICT""",
        # What each action changed, so that it can be undone.
        """CREATE TABLE changes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            at REAL NOT NULL,
            rows TEXT NOT NULL,
            undone INTEGER NOT NULL DEFAULT 0
        ) STRICT""",
        "CREATE TABLE drafts (place TEXT PRIMARY KEY, text TEXT NOT NULL) STRICT",
    ),
    (
        # What the user sent to an AI by pressing send, and what came back. All of it is private.
        # `wish` is what the user chose, `sent` the exact letter and `input` its fingerprint
        # without the part that a continued run leaves out. `subject` is a note or a task.
        """CREATE TABLE ai_runs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            job TEXT NOT NULL,
            subject INTEGER NOT NULL DEFAULT 0,
            started_at REAL NOT NULL,
            ended_at REAL,
            state TEXT NOT NULL,
            problem TEXT,
            wish TEXT NOT NULL,
            sent TEXT NOT NULL,
            input TEXT NOT NULL,
            model TEXT NOT NULL,
            tokens INTEGER,
            estimated INTEGER NOT NULL DEFAULT 0,
            refused INTEGER NOT NULL DEFAULT 0
        ) STRICT""",
        "CREATE INDEX ai_runs_by_subject ON ai_runs (job, subject)",
        """CREATE TABLE run_steps (
            run_id INTEGER NOT NULL REFERENCES ai_runs (id) ON DELETE CASCADE,
            place INTEGER NOT NULL,
            name TEXT NOT NULL,
            started_at REAL NOT NULL,
            ended_at REAL,
            PRIMARY KEY (run_id, place)
        ) STRICT""",
        # AUTOINCREMENT: a decision never comes to belong to another suggestion.
        """CREATE TABLE suggestions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            run_id INTEGER NOT NULL REFERENCES ai_runs (id) ON DELETE CASCADE,
            kind TEXT NOT NULL,
            subject INTEGER NOT NULL DEFAULT 0,
            place INTEGER NOT NULL DEFAULT 0,
            body TEXT NOT NULL
        ) STRICT""",
        "CREATE INDEX suggestions_by_run ON suggestions (run_id)",
        "CREATE INDEX suggestions_by_subject ON suggestions (kind, subject)",
        # What the user did with a suggestion, under its id. Apart, because this can be undone.
        # `about` says which article does not fit the task, and stays when the history goes.
        """CREATE TABLE decisions (
            id INTEGER PRIMARY KEY,
            state TEXT NOT NULL,
            task_id INTEGER,
            about TEXT NOT NULL DEFAULT ''
        ) STRICT""",
        # Pages the user attached to a task.
        """CREATE TABLE task_links (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            task_id INTEGER NOT NULL REFERENCES tasks (id),
            link TEXT NOT NULL,
            title TEXT NOT NULL,
            place TEXT NOT NULL DEFAULT '',
            date TEXT NOT NULL DEFAULT ''
        ) STRICT""",
        "CREATE INDEX task_links_by_task ON task_links (task_id)",
        # Every time something private left this machine: when, why, where to, and a fingerprint.
        """CREATE TABLE sends (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            at REAL NOT NULL,
            job TEXT NOT NULL,
            destination TEXT NOT NULL,
            seal TEXT NOT NULL
        ) STRICT""",
    ),
)
