"""Puts Gemini's finished batches into phrases.json: python3 scripts/ko/merge.py <done folder>"""
import glob, json, sys
out = {}
for file in sorted(glob.glob(sys.argv[1] + '/*.json')):
    out.update({k: v for k, v in json.load(open(file)).items() if v})
# one word for one thing, with the particles that change after it
WORDS = [('브릿지', '브리지'), *[('토픽' + a, '주제' + b) for a, b in [('이 ', '가 '), ('을', '를'), ('은', '는'), ('으로', '로'), ('과', '와'), ('', '')]],
    *[('빌드' + a, '작품' + b) for a, b in [('를', '을'), ('가 ', '이 '), ('는', '은'), ('와', '과'), (' ID', ' 번호'), (' 만들기', ' 만들기')]],
    ('새 빌드', '새 작품'), ('팀 빌드', '팀 작품'), ('앱 빌드', '앱 작품'), ('Lumine 빌드', 'Lumine 작품'), ('미리보기 작품을', '미리보기를')]
def same(text):
    for a, b in WORDS: text = text.replace(a, b)
    return text
out = {k: same(v) for k, v in out.items()}
out.update(json.load(open('scripts/ko/fixes.json')))  # by hand, last word
json.dump(dict(sorted(out.items())), open('scripts/ko/phrases.json', 'w'), ensure_ascii=False, indent=0)
print(len(out), 'phrases')
