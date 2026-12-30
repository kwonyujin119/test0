"""배포 때 decks/_list.json 을 만든다 (Pages 묶음에만 들어가고 저장소에는 커밋하지 않음).
토큰 없이 보는 기기가 GitHub API(1시간 60번 한도) 대신 이 파일로 교안 목록을 읽는다.
항목: name(파일 이름) · size · sha(git blob sha — GitHub contents API 의 sha 와 같음)
      + sum: 목록 화면용 요약 { title, n(장 수), when(저장 시각), cover(교안에서 slides 를 첫 장만 남긴 것) }
        → 목록 화면이 교안 파일을 하나씩 받지 않고 제목 · 표지를 그림 (교안 56개 17.5MB → 요약 약 0.5MB)"""
import json, os, subprocess
out = subprocess.run(['git', 'ls-files', '-s', '-z', '--', 'decks'], capture_output=True, check=True).stdout.decode('utf-8')
items = []
for rec in filter(None, out.split('\0')):
    meta, path = rec.split('\t', 1)
    name = path[len('decks/'):]
    if '/' in name or not name.lower().endswith('.json') or name == '_list.json':
        continue
    it = {'name': name, 'size': os.path.getsize(path), 'sha': meta.split()[1]}
    try:
        with open(path, encoding='utf-8') as f:
            d = json.load(f)
        if isinstance(d, dict):
            sl = d.get('slides') if isinstance(d.get('slides'), list) else []
            cover = {k: v for k, v in d.items() if k != 'slides'}
            cover['slides'] = sl[:1]
            it['sum'] = {'title': d.get('title') or name[:-5], 'n': len(sl), 'when': d.get('modified') or d.get('created') or '', 'cover': cover}
    except Exception as e:  # 깨진 교안이어도 목록에는 남김 (요약만 없음 → 화면이 원본을 읽어 오류를 보여 줌)
        print(f'요약 못 만듦: {name} ({e})')
    items.append(it)
with open('decks/_list.json', 'w', encoding='utf-8') as f:
    json.dump(items, f, ensure_ascii=False, separators=(',', ':'))
print(f'decks/_list.json: {len(items)}개')
