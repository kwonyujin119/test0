"""배포 때 decks/_list.json 을 만든다 (Pages 묶음에만 들어가고 저장소에는 커밋하지 않음).
토큰 없이 보는 기기가 GitHub API(1시간 60번 한도) 대신 이 파일로 교안 목록을 읽는다.
항목: name(파일 이름) · size · sha(git blob sha — GitHub contents API 의 sha 와 같음)"""
import json, os, subprocess
out = subprocess.run(['git', 'ls-files', '-s', '-z', '--', 'decks'], capture_output=True, check=True).stdout.decode('utf-8')
items = []
for rec in filter(None, out.split('\0')):
    meta, path = rec.split('\t', 1)
    name = path[len('decks/'):]
    if '/' in name or not name.lower().endswith('.json') or name == '_list.json':
        continue
    items.append({'name': name, 'size': os.path.getsize(path), 'sha': meta.split()[1]})
with open('decks/_list.json', 'w', encoding='utf-8') as f:
    json.dump(items, f, ensure_ascii=False)
print(f'decks/_list.json: {len(items)}개')
