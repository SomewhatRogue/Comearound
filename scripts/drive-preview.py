"""The Long Drive preview as one full page: VITE_DRIVE=1 npx vite build -c vite.solo.config.ts, then
python3 scripts/drive-preview.py OUT.html"""
import re, sys
s = open('dist-solo/index.html', encoding='utf-8').read()
about = ('A 3D sheepdog herding game. You are a dog driving fourteen sheep down one long valley, from a hill farm over a bridge '
         'and through a wood to a village green, before it gets dark. Five of the sheep have names and habits. Low-poly countryside, '
         'thick grass, golden evening light. Plays on a phone or a laptop. A preview of the next version of Come Bye.')
s, n = re.subn(r'<title>.*?</title>', f'<title>The Long Drive</title><meta name="claude:search" content="{about}">', s, count=1, flags=re.S)
assert n == 1
open(sys.argv[1], 'w', encoding='utf-8').write(s)
