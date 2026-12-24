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
)
