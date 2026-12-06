#!/usr/bin/env bash
# Build the handoff kit for another computer: AGENT.md + the 5 cruise skills + cruise-tracker (no screenshots).
# Usage: bash cruise-tracker/scripts/make-kit.sh [output.zip]   (run from the repo root)
set -euo pipefail
OUT="${1:-cruise-tracker-kit.zip}"
OUT="$(cd "$(dirname "$OUT")" && pwd)/$(basename "$OUT")"
TMP="$(mktemp -d)"; KIT="$TMP/cruise-tracker-kit"
mkdir -p "$KIT/.claude/skills"
cp cruise-tracker/handoff/AGENT.md "$KIT/AGENT.md"
cp cruise-tracker/handoff/LUKE-START-HERE.md "$KIT/LUKE-START-HERE.md"
for s in cruise-quote-tracker ncl-navigator royal-caribbean-navigator ncl-skill-repair royal-caribbean-skill-repair; do
  cp -R ".claude/skills/$s" "$KIT/.claude/skills/"
done
cp -R cruise-tracker "$KIT/"
rm -rf "$KIT/cruise-tracker/handoff"
find "$KIT/cruise-tracker/screenshots" -type f ! -name .gitkeep -delete
cat > "$KIT/CLAUDE.md" <<'EOF'
# Cruise Price Tracker
Luke: read `LUKE-START-HERE.md`. Claude: start with `AGENT.md` (handoff brief: plan mode first, interview the owner, then set up).
Project rules, owner decisions and status: `cruise-tracker/CLAUDE.md`. Skills: `.claude/skills/`.
EOF
rm -f "$OUT"; (cd "$TMP" && zip -qr "$OUT" cruise-tracker-kit)
rm -rf "$TMP"; echo "$OUT"
