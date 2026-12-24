# make app    open Pertune
# make mcp-demo  show how to connect Claude to made-up data
# make update  get the newest version, or keep this one when the new one does not work
# make restore  bring back an older backup of the data
# make check  run every check (CI runs exactly this)
# make skill  rebuild the page for AI chats after changing web/, and pack skills/pertune.zip
# make types  regenerate TypeScript types after changing the API

PY := cd backend && uv run --no-sync
WEB := cd web && npm run --silent
WEB_SOURCES := $(shell find web/src web/public -type f) web/index.html web/vite.config.ts
# These start whole programs and take the longest, so they run beside the other tests.
SLOW_TESTS := tests/test_ai_api.py tests/test_boundaries.py tests/test_main.py \
	tests/test_mcp.py tests/test_update.py
CHECKS := check-python-style check-python-types check-python-tests check-python-programs \
	check-boundaries \
	check-api-types check-web-style check-web-types check-web-tests check-app

.PHONY: app mcp-demo update restore trial check skill types setup browser $(CHECKS)

app: setup web/dist/index.html
	@$(PY) pertune

# Outside the project environment, which an update replaces.
update:
	@uv run --no-project --quiet python scripts/update.py

restore:
	@uv run --no-project --quiet python scripts/restore.py

# Does this version start with a copy of the data?
trial: setup web/dist/index.html
	@$(PY) python ../scripts/trial.py

mcp-demo: setup
	@echo "Chạy lệnh này để Claude Code dùng thử Pertune với dữ liệu hư cấu:"
	@echo
	@echo "claude mcp add --scope user pertune-demo -- '$(CURDIR)/backend/.venv/bin/python' -I -m pertune.mcp --demo"
	@echo
	@echo "Thử xong thì gỡ: claude mcp remove --scope user pertune-demo"

# Checks are independent, so they run side by side. -k reports every failure.
check: setup
	@$(MAKE) --no-print-directory -k -j4 $(CHECKS)
	@echo "Tất cả kiểm tra đều đạt."

types: setup
	@$(call generate_types,src/api/schema.d.ts)

skill: setup
	@$(WEB) build:chat -- --logLevel warn
	@$(PY) python -c "from pertune.api.skill import pack; open('../skills/pertune.zip', 'wb').write(pack())"
	@echo "Đã đóng gói: skills/pertune.zip"

setup: web/node_modules/.package-lock.json
	@cd backend && uv sync --locked --quiet

# npm ci fails when package.json and package-lock.json disagree.
web/node_modules/.package-lock.json: web/package.json web/package-lock.json
	@cd web && npm ci --no-fund --no-audit
	@touch $@

web/dist/index.html: $(WEB_SOURCES) web/node_modules/.package-lock.json
	@$(WEB) build -- --logLevel warn
	@touch $@

browser:
	@cd web && npx playwright install --only-shell chromium

check-python-style:
	@$(PY) ruff format --check . ../scripts && uv run --no-sync ruff check . ../scripts

check-python-types:
	@$(PY) pyright

check-python-tests:
	@$(PY) pytest $(SLOW_TESTS:%=--ignore=%)

check-python-programs:
	@$(PY) pytest $(SLOW_TESTS)

check-boundaries:
	@$(PY) lint-imports

check-api-types:
	@tmp=$$(mktemp -d) && trap 'rm -rf "$$tmp"' EXIT && \
	($(call generate_types,$$tmp/schema.d.ts)) && \
	diff web/src/api/schema.d.ts "$$tmp/schema.d.ts" || \
	{ echo "Kiểu dữ liệu của giao diện không khớp API. Chạy: make types"; exit 1; }

check-web-style:
	@$(WEB) lint

check-web-types:
	@$(WEB) typecheck

check-web-tests:
	@$(WEB) test

check-app: web/dist/index.html browser
	@$(WEB) e2e

define generate_types
(cd backend && uv run --no-sync python -m pertune.api.schema) > web/node_modules/.openapi-$$$$.json && \
(cd web && npx openapi-typescript node_modules/.openapi-$$$$.json --output $(1) >/dev/null); \
code=$$?; rm -f web/node_modules/.openapi-$$$$.json; (exit $$code)
endef
