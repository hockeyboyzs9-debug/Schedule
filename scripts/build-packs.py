#!/usr/bin/env python3
"""Convert content-src/*.txt (the same paste format the app accepts) into content-pack JSON."""
import json, re, sys, pathlib

root = pathlib.Path(__file__).resolve().parent.parent
for src in sorted((root / 'content-src').glob('*.txt')):
    pack_id = src.stem
    title, audience, boards = pack_id, 'family', []
    for line in src.read_text().splitlines():
        line = line.strip()
        if not line:
            continue
        if line.startswith('PACK:'):
            t, a = [x.strip() for x in line[5:].split('|')]
            title, audience = t, a
        elif line.startswith('Q:'):
            boards.append({'prompt': line[2:].strip(), 'answers': []})
        elif line.startswith('- '):
            m = re.match(r'^- (.*?)(?: \((.*)\))? = (\d+)$', line)
            if not m:
                sys.exit(f'{src.name}: bad line: {line}')
            ans = {'text': m.group(1), 'points': int(m.group(3))}
            if m.group(2):
                ans['accept'] = [x.strip() for x in m.group(2).split(',') if x.strip()]
            boards[-1]['answers'].append(ans)
    items = []
    for i, b in enumerate(boards, 1):
        total = sum(a['points'] for a in b['answers'])
        if not (3 <= len(b['answers']) <= 8) or total > 100:
            sys.exit(f'{src.name} board {i} "{b["prompt"]}": {len(b["answers"])} answers, total {total}')
        b['answers'].sort(key=lambda a: -a['points'])
        items.append({'id': f'b{i}', 'type': 'revealBoard', 'prompt': b['prompt'], 'basis': 'writer-estimate', 'answers': b['answers']})
    out = {'id': pack_id, 'title': title, 'game': 'crowd-says', 'audience': audience, 'createdAt': '2026-12-04',
           'notes': 'Answers and points are Claude estimates, not real survey data.', 'items': items}
    dest = root / 'src/games/crowd-says/content' / f'{pack_id}.json'
    dest.write_text(json.dumps(out, indent=2, ensure_ascii=False) + '\n')
    print(f'{dest.relative_to(root)}: {len(items)} boards')
