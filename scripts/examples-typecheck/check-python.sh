#!/usr/bin/env bash
# Typechecks every Python example on the site against the published SDKs, as tsc does for
# the TypeScript ones, so a renamed or missing SDK call fails the gate instead of a reader's first run.
set -euo pipefail
cd "$(dirname "$0")"
venv="${TMPDIR:-/tmp}/tangle-website-py-examples"
python3 -m venv "$venv"
"$venv/bin/pip" install --quiet --disable-pip-version-check -r requirements.txt
"$venv/bin/mypy" --python-version 3.12 --ignore-missing-imports --no-error-summary agents/*.py compare/*.py guides/*.py router/*.py ../../src/components/sandbox/*.py
