#!/usr/bin/env python3
"""이미지 함 — Claude 세션끼리 그림을 주고받는 곳 (사용자 지시 2026-12-24)

그림은 저장소의 shared-images/ 에, 목록은 shared-images/index.json 에 둔다.
main 에 병합해야 다른 세션이 볼 수 있다(교안 목록의 「이미지 함」 화면에도 그때 보임).

  python3 tools/image-box/box.py add 그림.png --name "305 지휘소 장면" --note "실감 장면 배경" --tags 305,배경
  python3 tools/image-box/box.py list [찾을말]          # origin/main 기준 목록 (다른 세션이 올린 것 포함)
  python3 tools/image-box/box.py get "305 지휘소 장면" [저장할곳]   # origin/main 에서 꺼내기 — 작업 브랜치를 바꾸지 않음
  python3 tools/image-box/box.py rm "305 지휘소 장면"   # 목록과 파일에서 뺌 (남이 올린 것은 사용자에게 먼저 묻는다)

add 는 그림을 줄여 저장한다: 긴 변 1600px 이하, 500KB 이하(JPEG, 투명이 있으면 PNG).
저장소 용량(git 은 지운 그림도 기록에 영구히 남음)을 아끼기 위함. --keep 은 줄이지 않되 2MB 를 넘으면 거절.
shared-images/ 는 공개 파일이다(사이트에서 누구나 읽음). 개인정보 · 비공개 그림은 올리기 전에 사용자에게 묻는다.
"""
import argparse, datetime, io, json, os, re, subprocess, sys

ROOT = subprocess.run(['git', 'rev-parse', '--show-toplevel'], capture_output=True, text=True).stdout.strip() or os.getcwd()
DIR = 'shared-images'
INDEX = os.path.join(ROOT, DIR, 'index.json')
MAX_SIDE, MAX_BYTES, KEEP_MAX = 1600, 500 * 1024, 2 * 1024 * 1024
ABOUT = 'Claude 세션끼리 주고받는 그림 — tools/image-box/box.py 로 올리고 꺼낸다. 공개 파일이므로 개인정보 · 비공개 그림은 넣지 않는다.'


def git(*a, check=True):
    r = subprocess.run(['git', '-C', ROOT, *a], capture_output=True)
    if check and r.returncode:
        sys.exit('git ' + ' '.join(a) + ' 실패: ' + r.stderr.decode('utf-8', 'replace').strip())
    return r


def load_local():
    try:
        with open(INDEX, encoding='utf-8') as f:
            j = json.load(f)
    except FileNotFoundError:
        j = {}
    j.setdefault('about', ABOUT)
    j.setdefault('items', [])
    return j


def load_main():
    git('fetch', '-q', 'origin', 'main')
    r = git('show', 'origin/main:' + DIR + '/index.json', check=False)
    if r.returncode:
        return {'about': ABOUT, 'items': []}
    return json.loads(r.stdout.decode('utf-8'))


def save_local(j):
    os.makedirs(os.path.dirname(INDEX), exist_ok=True)
    j['modified'] = now()
    with open(INDEX, 'w', encoding='utf-8') as f:
        json.dump(j, f, ensure_ascii=False, indent=1)
        f.write('\n')


def now():
    return datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds')


def who(by):
    if by:
        return by
    sid = os.environ.get('CLAUDE_CODE_SESSION_ID', '')
    return '세션 ' + sid[-6:] if sid else 'Claude 세션'


def slug(name):
    s = re.sub(r'[\\/:*?"<>|#%\s]+', '-', name.strip()).strip('-.')
    return s[:60] or 'image'


def shrink(src, keep):
    from PIL import Image, ImageOps
    raw = open(src, 'rb').read()
    im = Image.open(io.BytesIO(raw))
    im = ImageOps.exif_transpose(im)
    alpha = im.mode in ('RGBA', 'LA') or (im.mode == 'P' and 'transparency' in im.info)
    ext0 = os.path.splitext(src)[1].lower().lstrip('.')
    if not keep and ext0 in ('png', 'jpg', 'jpeg', 'webp') and len(raw) <= MAX_BYTES and max(im.size) <= MAX_SIDE and not im.getexif().get(0x0112):
        return raw, 'jpg' if ext0 == 'jpeg' else ext0, im.size  # 이미 작으면 원본 그대로
    if keep:
        if len(raw) > KEEP_MAX:
            sys.exit(f'--keep: {len(raw) // 1024}KB — 2MB 를 넘어 올리지 않습니다 (--keep 없이 올리면 줄여 줍니다)')
        ext = os.path.splitext(src)[1].lower().lstrip('.') or 'png'
        return raw, ext, im.size
    if max(im.size) > MAX_SIDE:
        im.thumbnail((MAX_SIDE, MAX_SIDE), Image.LANCZOS)
    if alpha:
        im = im.convert('RGBA')
        for _ in range(6):  # 투명 PNG 는 화질을 낮출 수 없어 크기를 줄여 맞춤
            b = io.BytesIO(); im.save(b, 'PNG', optimize=True); data = b.getvalue()
            if len(data) <= MAX_BYTES:
                break
            f = max(0.5, (MAX_BYTES / len(data)) ** 0.5 * 0.95)
            im = im.resize((max(1, int(im.width * f)), max(1, int(im.height * f))), Image.LANCZOS)
        return data, 'png', im.size
    im = im.convert('RGB')
    for q in (88, 82, 75, 68, 60, 52):
        b = io.BytesIO(); im.save(b, 'JPEG', quality=q, optimize=True, progressive=True); data = b.getvalue()
        if len(data) <= MAX_BYTES:
            break
    b = io.BytesIO(); im.save(b, 'PNG', optimize=True); png = b.getvalue()
    if len(png) < len(data):  # 도표 · 그림판 같은 그림은 PNG 가 더 작고 글자도 안 뭉개짐
        return png, 'png', im.size
    return data, 'jpg', im.size


def find(items, key):
    k = key.strip()
    hit = [x for x in items if x['name'] == k or x['file'] == k or x['file'].rsplit('.', 1)[0] == k]
    if not hit:
        hit = [x for x in items if k.lower() in x['name'].lower()]
    if len(hit) > 1:
        sys.exit('여러 개가 맞습니다 — 파일 이름으로 정확히 고르세요:\n' + '\n'.join(f"  {x['file']}  ({x['name']})" for x in hit))
    if not hit:
        sys.exit('이미지 함에 없습니다: ' + key + ' (list 로 확인. 방금 올린 것은 main 에 병합해야 다른 세션에서 보입니다)')
    return hit[0]


def cmd_add(a):
    if not os.path.isfile(a.file):
        sys.exit('파일이 없습니다: ' + a.file)
    j = load_local()
    names = {x['name'].strip().lower() for x in j['items']} | {x['name'].strip().lower() for x in load_main()['items']}
    if a.name.strip().lower() in names:
        sys.exit('같은 이름의 그림이 이미 있습니다: ' + a.name + ' — 다른 이름을 쓰거나, 바꾸려면 rm 한 뒤 다시 올리세요')
    data, ext, (w, h) = shrink(a.file, a.keep)
    taken = {x['file'] for x in j['items']} | {x['file'] for x in load_main()['items']}
    day = datetime.date.today().strftime('%Y%m%d')
    base = f'{day}-{slug(a.name)}'
    fn, i = f'{base}.{ext}', 2
    while fn in taken or os.path.exists(os.path.join(ROOT, DIR, fn)):
        fn, i = f'{base}-{i}.{ext}', i + 1
    os.makedirs(os.path.join(ROOT, DIR), exist_ok=True)
    with open(os.path.join(ROOT, DIR, fn), 'wb') as f:
        f.write(data)
    item = {'file': fn, 'name': a.name.strip(), 'by': who(a.by), 'created': now(), 'w': w, 'h': h, 'size': len(data)}
    if a.note:
        item['note'] = a.note.strip()
    tags = [t.strip() for t in (a.tags or '').split(',') if t.strip()]
    if tags:
        item['tags'] = tags
    j['items'].insert(0, item)
    save_local(j)
    print(f'올림: {DIR}/{fn}  ({w}x{h}, {len(data) // 1024}KB)')
    print(f'다음: git add {DIR}/{fn} {DIR}/index.json → 커밋 → main 병합(merge-main) 해야 다른 세션이 봅니다')


def cmd_list(a):
    items = load_main()['items']
    if a.q:
        q = a.q.lower()
        items = [x for x in items if q in (x['name'] + ' ' + x.get('note', '') + ' ' + ' '.join(x.get('tags', []))).lower()]
    if not items:
        print('(없음)')
    for x in items:
        tg = (' #' + ' #'.join(x['tags'])) if x.get('tags') else ''
        print(f"{x['file']}\t{x['name']}\t{x['by']}\t{x['created'][:10]}\t{x.get('w')}x{x.get('h')}{tg}" + (f"\t— {x['note']}" if x.get('note') else ''))


def cmd_get(a):
    x = find(load_main()['items'], a.key)
    r = git('show', f'origin/main:{DIR}/{x["file"]}', check=False)
    if r.returncode:
        sys.exit('main 에 파일이 없습니다: ' + x['file'])
    dest = a.dest or os.path.join(ROOT, 'generated-images', x['file'])
    if os.path.isdir(dest) or dest.endswith(('/', os.sep)):
        dest = os.path.join(dest, x['file'])
    os.makedirs(os.path.dirname(os.path.abspath(dest)), exist_ok=True)
    with open(dest, 'wb') as f:
        f.write(r.stdout)
    print(f'꺼냄: {dest}  ({x["name"]}, {x["by"]})')
    print(f'교안 · 페이지에서 바로 쓰려면 경로: {DIR}/{x["file"]}')


def cmd_rm(a):
    j = load_local()
    x = find(j['items'], a.key)
    j['items'] = [y for y in j['items'] if y['file'] != x['file']]
    save_local(j)
    p = os.path.join(ROOT, DIR, x['file'])
    if os.path.exists(p):
        git('rm', '-q', '--', os.path.join(DIR, x['file']))
    print(f'뺌: {x["file"]} ({x["name"]}) — 커밋 · 병합해야 반영. git 기록에는 남아 용량은 줄지 않습니다')


def main():
    p = argparse.ArgumentParser(description='이미지 함 — Claude 세션끼리 그림 주고받기')
    s = p.add_subparsers(dest='cmd', required=True)
    x = s.add_parser('add', help='그림 올리기'); x.add_argument('file'); x.add_argument('--name', required=True); x.add_argument('--note'); x.add_argument('--tags'); x.add_argument('--by'); x.add_argument('--keep', action='store_true')
    x = s.add_parser('list', help='목록 (origin/main)'); x.add_argument('q', nargs='?')
    x = s.add_parser('get', help='꺼내기 (origin/main)'); x.add_argument('key'); x.add_argument('dest', nargs='?')
    x = s.add_parser('rm', help='빼기'); x.add_argument('key')
    a = p.parse_args()
    {'add': cmd_add, 'list': cmd_list, 'get': cmd_get, 'rm': cmd_rm}[a.cmd](a)


if __name__ == '__main__':
    main()
