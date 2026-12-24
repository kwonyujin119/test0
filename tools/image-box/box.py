#!/usr/bin/env python3
"""이미지 함 — Claude 세션끼리 그림을 주고받는 곳 (사용자 지시 2026-12-24)

그림은 저장소 main 의 shared-images/ 에, 목록은 shared-images/index.json 에 있다.
add · rm 은 작업 폴더 · 작업 브랜치를 건드리지 않고 **최신 origin/main 위에 바로 커밋해 푸시**한다
(여러 세션이 동시에 올려도 목록이 충돌하지 않게 — 푸시가 거절되면 다시 받아 다시 만듦). 병합 · worktree 가 필요 없다.

  python3 tools/image-box/box.py add 그림.png --name "305 지휘소 장면" --note "실감 장면 배경" --tags 305,배경
  python3 tools/image-box/box.py list [찾을말]
  python3 tools/image-box/box.py get "305 지휘소 장면" [저장할곳]     # 기본: 이 도구가 든 checkout 의 generated-images/
  python3 tools/image-box/box.py rm "305 지휘소 장면"                 # 남이 올린 것은 사용자에게 먼저 묻는다

add 는 그림을 다시 저장한다: 긴 변 1600px · 500KB 이하, 사진 속 정보(EXIF · GPS · 생성 프롬프트)는 지움.
--keep 은 크기를 줄이지 않되(2MB 까지) 정보는 지움. 같은 그림(내용이 같은 것) · 같은 이름은 거절.
shared-images/ 는 공개 파일이다(사이트에서 누구나 읽음). 개인정보 · 비공개 그림은 올리기 전에 사용자에게 묻는다.
"""
import argparse, datetime, hashlib, io, json, os, re, subprocess, sys, tempfile, time, unicodedata

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))  # 이 도구가 든 checkout (지금 폴더가 아니라) — 읽기 · get 기본 저장 위치에만 씀
DIR = 'shared-images'
IDX = DIR + '/index.json'
MAX_SIDE, MAX_BYTES, KEEP_MAX = 1600, 500 * 1024, 2 * 1024 * 1024
WARN_TOTAL = 50 * 1024 * 1024
ABOUT = 'Claude 세션끼리 주고받는 그림 — tools/image-box/box.py 로 올리고 꺼낸다(main 에 바로 커밋). 공개 파일이므로 개인정보 · 비공개 그림은 넣지 않는다.'
SAFE = re.compile(r'^[^/\\.][^/\\]*\.(jpg|png|webp|gif)$')


def git(*a, inp=None, env=None, check=True):
    r = subprocess.run(['git', '-C', ROOT, *a], input=inp, capture_output=True, env=env)
    if check and r.returncode:
        sys.exit('git ' + ' '.join(a[:3]) + ' 실패: ' + r.stderr.decode('utf-8', 'replace').strip())
    return r


def fetch():
    r = git('fetch', '-q', 'origin', 'main', check=False)
    if r.returncode:
        sys.exit('origin/main 을 받지 못했습니다(네트워크 확인): ' + r.stderr.decode('utf-8', 'replace').strip())
    return git('rev-parse', 'origin/main').stdout.decode().strip()


def read_index(rev):
    r = git('show', f'{rev}:{IDX}', check=False)
    j = json.loads(r.stdout.decode('utf-8')) if r.returncode == 0 else {}
    j['about'] = ABOUT
    j['items'] = [x for x in j.get('items', []) if isinstance(x, dict) and SAFE.match(str(x.get('file', '')))]
    return j


def now():
    return datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds')


def sid():
    return os.environ.get('CLAUDE_CODE_SESSION_ID', '')


def who(by):
    return by or ('세션 ' + sid()[-6:] if sid() else 'Claude 세션')


def slug(name):
    s = unicodedata.normalize('NFC', name.strip())
    s = re.sub(r'[^0-9A-Za-z가-힣ㄱ-ㅎㅏ-ㅣ_-]+', '-', s).strip('-')
    return s[:50] or 'image'


def publish(mutate, msg):
    """최신 origin/main 위에 바로 커밋해 푸시. mutate(index) → (바꿀 파일 {경로: bytes|None}, 보고할 말)."""
    for attempt in range(5):
        base = fetch()
        j = read_index(base)
        files, report = mutate(j)
        j['modified'] = now()
        files[IDX] = (json.dumps(j, ensure_ascii=False, indent=1) + '\n').encode('utf-8')
        with tempfile.TemporaryDirectory() as td:
            env = dict(os.environ, GIT_INDEX_FILE=os.path.join(td, 'index'))
            git('read-tree', base, env=env)
            for path, data in files.items():
                if data is None:
                    git('update-index', '--force-remove', '--', path, env=env)
                else:
                    blob = git('hash-object', '-w', '--stdin', inp=data).stdout.decode().strip()
                    git('update-index', '--add', '--cacheinfo', f'100644,{blob},{path}', env=env)
            tree = git('write-tree', env=env).stdout.decode().strip()
        body = msg + '\n\nCo-Authored-By: Claude <noreply@anthropic.com>' + (f'\nClaude-Session: https://claude.ai/code/{sid()}' if sid() else '')
        commit = git('commit-tree', tree, '-p', base, '-m', body).stdout.decode().strip()
        r = git('push', '-q', 'origin', f'{commit}:refs/heads/main', check=False)
        if r.returncode == 0:
            total = sum(int(x.get('size') or 0) for x in j['items'])
            print(report)
            print(f'main 에 바로 올렸습니다(커밋 {commit[:7]}). 다른 세션은 지금 list · get 으로 보고, 화면(이미지 함)에는 배포 뒤 1~2분에 보입니다.')
            print(f'이미지 함 합계 {len(j["items"])}장 · {total / 1048576:.1f}MB' + (' — 50MB 를 넘었습니다. 안 쓰는 그림을 정리할지 사용자에게 물어 주세요(git 기록에는 남음)' if total > WARN_TOTAL else ''))
            return
        time.sleep(2 + attempt * 2)  # 다른 세션이 먼저 푸시함 — 다시 받아 다시 만듦
    sys.exit('main 에 푸시하지 못했습니다(5번 시도): ' + r.stderr.decode('utf-8', 'replace').strip())


def encode(src, keep):
    from PIL import Image, ImageOps
    Image.MAX_IMAGE_PIXELS = 120_000_000
    raw = open(src, 'rb').read()
    try:
        im = Image.open(io.BytesIO(raw))
        fmt = im.format
        if getattr(im, 'is_animated', False):  # 움직이는 GIF · WebP: 모든 장면을 다시 저장해 정보(EXIF · 주석)를 지움, 크기는 그대로(2MB 까지)
            if fmt not in ('GIF', 'WEBP'):
                sys.exit('움직이는 그림은 GIF · WebP 만 받습니다')
            from PIL import ImageSequence
            frames, durs = [], []
            for fr in ImageSequence.Iterator(im):
                durs.append(int(fr.info.get('duration', 100) or 100))
                c = Image.new('RGBA', fr.size); c.paste(fr.convert('RGBA'))  # 새 그림에 옮겨 정보가 따라오지 않게
                frames.append(c)
            b = io.BytesIO()
            frames[0].save(b, fmt, save_all=True, append_images=frames[1:], duration=durs, loop=int(im.info.get('loop', 0) or 0), **({'lossless': True} if fmt == 'WEBP' else {'disposal': 2}))
            data = b.getvalue()
            if len(data) > KEEP_MAX:
                sys.exit(f'움직이는 그림 {len(data) // 1024}KB — 2MB 를 넘어 올리지 않습니다')
            print(f'알림: 움직이는 그림({len(frames)}장면)이라 크기는 줄이지 않고 정보만 지워 올립니다')
            return data, fmt.lower(), im.size
        if fmt == 'JPEG' and not keep:
            im.draft('RGB', (MAX_SIDE, MAX_SIDE))  # 큰 사진을 읽을 때부터 줄여 메모리를 아낌
        im = ImageOps.exif_transpose(im)  # 회전 정보대로 돌린 뒤, 저장할 때는 정보를 모두 버림
    except Image.DecompressionBombError:
        sys.exit('그림이 너무 큽니다(1억 2천만 화소 초과)')
    except (OSError, ValueError) as e:
        sys.exit('그림 파일을 읽지 못했습니다(JPEG · PNG · WebP · GIF 만): ' + str(e))
    if keep and len(raw) > KEEP_MAX:
        sys.exit(f'--keep: {len(raw) // 1024}KB — 2MB 를 넘어 올리지 않습니다(--keep 없이 올리면 줄여 줍니다)')
    if not keep and max(im.size) > MAX_SIDE:
        im.thumbnail((MAX_SIDE, MAX_SIDE), Image.LANCZOS)
    alpha = im.mode in ('RGBA', 'LA', 'PA') or (im.mode == 'P' and 'transparency' in im.info)
    limit = KEEP_MAX if keep else MAX_BYTES

    def png(img):
        b = io.BytesIO(); img.save(b, 'PNG', optimize=True); return b.getvalue()
    if alpha:
        im = im.convert('RGBA')
        for _ in range(6):  # 투명 PNG 는 화질을 낮출 수 없어 크기를 줄여 맞춤
            data = png(im)
            if len(data) <= limit or keep:
                break
            f = max(0.5, (limit / len(data)) ** 0.5 * 0.95)
            im = im.resize((max(1, int(im.width * f)), max(1, int(im.height * f))), Image.LANCZOS)
        if keep and len(data) > KEEP_MAX:
            sys.exit('--keep: 다시 저장하니 2MB 를 넘습니다(--keep 없이 올리세요)')
        return data, 'png', im.size
    im = im.convert('RGB')
    for q in ((95, 90, 85, 80) if keep else (88, 82, 75, 68, 60, 52)):
        b = io.BytesIO(); im.save(b, 'JPEG', quality=q, optimize=True, progressive=True); data = b.getvalue()
        if len(data) <= limit:
            break
    if keep and len(data) > KEEP_MAX:
        sys.exit('--keep: 다시 저장해도 2MB 를 넘습니다(--keep 없이 올리세요)')
    if fmt != 'JPEG':  # 도표 · 그림판 같은 그림은 PNG 가 더 작고 글자도 안 뭉개짐 (사진은 시도하지 않음)
        p = png(im)
        if len(p) < len(data) or (keep and fmt == 'PNG' and len(p) <= KEEP_MAX):
            return p, 'png', im.size
    return data, 'jpg', im.size


def find(items, key, exact=False):
    k = unicodedata.normalize('NFC', key.strip())
    hit = [x for x in items if x['name'] == k or x['file'] == k or x['file'].rsplit('.', 1)[0] == k]
    if not hit and exact:  # rm 은 정확히 맞을 때만 — 한 글자로 남의 그림이 빠지지 않게
        part = [x for x in items if k.lower() in x['name'].lower()]
        sys.exit('정확히 맞는 그림이 없습니다: ' + key + ('\n비슷한 것 — 이름이나 파일 이름을 그대로 쓰세요:\n' + '\n'.join(f"  {x['file']}  ({x['name']})" for x in part) if part else ''))
    if not hit:
        hit = [x for x in items if k.lower() in x['name'].lower()]
    if len(hit) > 1:
        sys.exit('여러 개가 맞습니다 — 파일 이름으로 정확히 고르세요:\n' + '\n'.join(f"  {x['file']}  ({x['name']})" for x in hit))
    if not hit:
        sys.exit('이미지 함에 없습니다: ' + key + ' (list 로 확인)')
    return hit[0]


def cmd_add(a):
    if not os.path.isfile(a.file):
        sys.exit('파일이 없습니다: ' + a.file)
    name = unicodedata.normalize('NFC', a.name.strip())
    if not name:
        sys.exit('--name 이 비었습니다')
    data, ext, (w, h) = encode(a.file, a.keep)
    digest = hashlib.sha256(data).hexdigest()
    tags = [t.strip() for t in (a.tags or '').split(',') if t.strip()]

    def mutate(j):
        for x in j['items']:
            if x['name'].strip().lower() == name.lower():
                sys.exit(f'같은 이름의 그림이 이미 있습니다: {name} ({x["file"]}) — 다른 이름을 쓰거나, 바꾸려면 rm 한 뒤 다시 올리세요')
            if x.get('sha') == digest[:16]:
                sys.exit(f'같은 그림이 이미 있습니다: {x["name"]} ({DIR}/{x["file"]})')
        fn = f'{datetime.date.today():%Y%m%d}-{slug(name)}-{digest[:6]}.{ext}'  # 내용 해시를 붙여 동시에 올려도 파일 이름이 안 겹침
        item = {'file': fn, 'name': name, 'by': who(a.by), 'created': now(), 'w': w, 'h': h, 'size': len(data), 'sha': digest[:16]}
        if a.note:
            item['note'] = a.note.strip()
        if tags:
            item['tags'] = tags
        j['items'].insert(0, item)
        return {f'{DIR}/{fn}': data}, f'올림: {DIR}/{fn}  ({w}x{h}, {len(data) // 1024}KB)\n교안 · 페이지에서 쓰는 경로: {DIR}/{fn}'
    publish(mutate, f'이미지 함: {name} 올림')


def cmd_list(a):
    items = read_index(fetch())['items']
    if a.q:
        q = a.q.lower()
        items = [x for x in items if q in (x['name'] + ' ' + str(x.get('note', '')) + ' ' + ' '.join(x.get('tags') or [])).lower()]
    if not items:
        print('(없음)')
    for x in items:
        tg = (' #' + ' #'.join(x['tags'])) if x.get('tags') else ''
        print(f"{x['file']}\t{x['name']}\t{x.get('by', '')}\t{str(x.get('created', ''))[:10]}\t{x.get('w')}x{x.get('h')}{tg}" + (f"\t— {x['note']}" if x.get('note') else ''))


def cmd_get(a):
    base = fetch()
    x = find(read_index(base)['items'], a.key)
    r = git('show', f'{base}:{DIR}/{x["file"]}', check=False)
    if r.returncode:
        sys.exit('main 에 파일이 없습니다: ' + x['file'])
    dest = a.dest or os.path.join(ROOT, 'generated-images', x['file'])
    if os.path.isdir(dest) or dest.endswith(('/', os.sep)):
        dest = os.path.join(dest, x['file'])
    os.makedirs(os.path.dirname(os.path.abspath(dest)), exist_ok=True)
    with open(dest, 'wb') as f:
        f.write(r.stdout)
    print(f'꺼냄: {os.path.abspath(dest)}  ({x["name"]}, {x.get("by", "")})')
    print(f'교안 · 페이지에서 쓰는 경로: {DIR}/{x["file"]}')


def cmd_rm(a):
    def mutate(j):
        x = find(j['items'], a.key, exact=True)
        if not a.force:
            r = git('grep', '-l', '-F', f'{DIR}/{x["file"]}', 'origin/main', '--', 'decks', 'documents', '*.html', '*.js', '*.json', check=False)
            used = [l.split(':', 1)[1] for l in r.stdout.decode('utf-8', 'replace').splitlines() if not l.endswith(IDX)]
            if used:
                sys.exit('이 그림을 쓰는 파일이 있어 빼지 않았습니다(빼면 깨짐):\n  ' + '\n  '.join(used) + '\n그래도 빼려면 --force')
        j['items'] = [y for y in j['items'] if y['file'] != x['file']]
        return {f'{DIR}/{x["file"]}': None}, f'뺌: {x["file"]} ({x["name"]}) — git 기록에는 남아 용량은 줄지 않습니다'
    publish(mutate, f'이미지 함: {a.key} 뺌')


def main():
    p = argparse.ArgumentParser(description='이미지 함 — Claude 세션끼리 그림 주고받기 (main 에 바로 커밋)')
    s = p.add_subparsers(dest='cmd', required=True)
    x = s.add_parser('add', help='그림 올리기'); x.add_argument('file'); x.add_argument('--name', required=True); x.add_argument('--note'); x.add_argument('--tags'); x.add_argument('--by'); x.add_argument('--keep', action='store_true')
    x = s.add_parser('list', help='목록'); x.add_argument('q', nargs='?')
    x = s.add_parser('get', help='꺼내기'); x.add_argument('key'); x.add_argument('dest', nargs='?')
    x = s.add_parser('rm', help='빼기'); x.add_argument('key'); x.add_argument('--force', action='store_true')
    a = p.parse_args()
    {'add': cmd_add, 'list': cmd_list, 'get': cmd_get, 'rm': cmd_rm}[a.cmd](a)


if __name__ == '__main__':
    main()
