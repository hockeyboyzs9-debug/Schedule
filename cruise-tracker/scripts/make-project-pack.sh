#!/usr/bin/env bash
# Build the claude.ai Project pack: 5 skill zips + Project files + instructions.
# Usage (repo root): bash cruise-tracker/scripts/make-project-pack.sh [output.zip]
set -euo pipefail
OUT="${1:-cruise-tracker/claude-project/cruise-tracker-claude-project.zip}"
OUT="$(cd "$(dirname "$OUT")" && pwd)/$(basename "$OUT")"
SRC=cruise-tracker/claude-project
TMP="$(mktemp -d)"; PACK="$TMP/cruise-tracker-claude-project"
mkdir -p "$PACK/1-skills" "$PACK/2-project-files"

# 1. One zip per skill, each holding <skill-name>/SKILL.md (the layout claude.ai's skill upload expects)
for s in cruise-quote-tracker ncl-navigator royal-caribbean-navigator ncl-skill-repair royal-caribbean-skill-repair; do
  (cd .claude/skills && zip -qr "$PACK/1-skills/$s.zip" "$s")
done

# 2. Project files
cp "$SRC/AGENT.md" "$PACK/2-project-files/AGENT.md"
cp cruise-tracker/CLAUDE.md "$PACK/2-project-files/cruise-tracker-CLAUDE.md"
cp cruise-tracker/quotes.json "$PACK/2-project-files/quotes.json"
cp cruise-tracker/scripts/import-csv.cjs "$PACK/2-project-files/import-csv.js.txt"
[ -f "$SRC/LESSONS.md" ] && cp "$SRC/LESSONS.md" "$PACK/2-project-files/LESSONS.md"
# all history files -> one history.csv with a quote_id column
python3 - "$PACK/2-project-files/history.csv" <<'EOF'
import csv, glob, os, sys
rows, head = [], None
for f in sorted(glob.glob('cruise-tracker/history/*.csv')):
    with open(f, newline='') as fh:
        r = csv.reader(fh); h = next(r, None)
        if not h: continue
        head = head or h
        rows += [[os.path.basename(f)[:-4]] + x for x in r if x]
with open(sys.argv[1], 'w', newline='') as fh:
    w = csv.writer(fh); w.writerow(['quote_id'] + head); w.writerows(rows)
EOF

# 3. Instructions + setup guide
cp "$SRC/PROJECT-INSTRUCTIONS.txt" "$PACK/3-project-instructions.txt"
cp "$SRC/SETUP.md" "$PACK/SETUP.md"

rm -f "$OUT"; (cd "$TMP" && zip -qr "$OUT" cruise-tracker-claude-project)
rm -rf "$TMP"; echo "$OUT"
