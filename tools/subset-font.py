#!/usr/bin/env python3
"""明朝体フォント（しっぽり明朝 B1, SIL OFL 1.1）を、ゲームで使う文字だけに絞って assets/fonts/ に作る。

ゲームの文字（index.html・js/・css/ の文字）を変えたら実行し直す:
    pip install fonttools brotli
    python3 tools/subset-font.py
元のフォント（各15MB）は tools/.fontcache/ にダウンロードして使う（git には入れない）。
test.js が「ソースの文字がすべてフォントに入っているか」を assets/fonts/chars.txt で確かめる。
"""
import glob, os, subprocess, sys, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, 'tools', '.fontcache')
OUT = os.path.join(ROOT, 'assets', 'fonts')
SRC = 'https://raw.githubusercontent.com/google/fonts/main/ofl/shipporiminchob1/'
WEIGHTS = {'Regular': 'mincho-400.woff2', 'Bold': 'mincho-700.woff2'}

def sources():
    files = [os.path.join(ROOT, 'index.html')] + glob.glob(os.path.join(ROOT, 'css', '*.css'))
    files += [f for f in glob.glob(os.path.join(ROOT, 'js', '**', '*.js'), recursive=True) if '/vendor/' not in f]
    return files

def chars():
    s = set(chr(c) for c in range(0x20, 0x7f))                      # ASCII
    s |= set(chr(c) for c in range(0x3000, 0x3100))                 # 記号・ひらがな・カタカナ
    s |= set(chr(c) for c in range(0xff01, 0xff5f))                 # 全角英数・記号
    s |= set('★☆○●◎◇◆□■△▲▽▼→←↑↓・…ー〜～')
    for f in sources():
        s |= set(open(f, encoding='utf-8').read())
    return ''.join(sorted(c for c in s if c >= ' '))

def main():
    os.makedirs(CACHE, exist_ok=True); os.makedirs(OUT, exist_ok=True)
    text = chars()
    for w, out in WEIGHTS.items():
        ttf = os.path.join(CACHE, f'ShipporiMinchoB1-{w}.ttf')
        if not os.path.exists(ttf):
            print('download', ttf); urllib.request.urlretrieve(SRC + f'ShipporiMinchoB1-{w}.ttf', ttf)
        subprocess.run([sys.executable, '-m', 'fontTools.subset', ttf, '--text=' + text, '--flavor=woff2',
                        '--layout-features=*', '--output-file=' + os.path.join(OUT, out)], check=True)
        print(out, os.path.getsize(os.path.join(OUT, out)) // 1024, 'KB')
    lic = os.path.join(CACHE, 'OFL.txt')
    if not os.path.exists(lic): urllib.request.urlretrieve(SRC + 'OFL.txt', lic)
    open(os.path.join(OUT, 'OFL.txt'), 'w', encoding='utf-8').write(open(lic, encoding='utf-8').read())
    open(os.path.join(OUT, 'chars.txt'), 'w', encoding='utf-8').write(text)
    print(len(text), 'chars')

if __name__ == '__main__':
    main()
