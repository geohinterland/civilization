"""Subset Noto Serif TC (SIL OFL) to the characters the app uses."""
import glob,subprocess
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools import subset
A='/tmp/uk/app/ukciv/'
t=set()
for f in glob.glob(A+'**/*',recursive=True):
    if f.endswith(('.js','.json','.html','.css')): t|=set(open(f,encoding='utf-8').read())
U={ord(c) for c in t if ord(c)>=0x20}
old=set(TTFont(A+'fonts/usaciv-tc.woff2').getBestCmap())
f=TTFont('/tmp/uk/font/NSTC.ttf',lazy=False)
o=subset.Options(); o.layout_features=['kern','palt','locl','ccmp','liga']; o.flavor='woff2'; o.name_IDs=['*']; o.notdef_outline=True
s=subset.Subsetter(o)
only=TTFont(A+'fonts/usaciv-tc.woff2').getBestCmap()
latin=any(65<=c<=90 for c in only)
want={c for c in U if c>=0x2000 or latin}
s.populate(unicodes=want); s.subset(f)
f=instancer.instantiateVariableFont(f,{'wght':(400,700)})
f.flavor='woff2'; f.save('/tmp/uk/font/out.woff2')
import os; print(len(want),'missing',''.join(chr(c) for c in want if c not in f.getBestCmap() and 0x3400<=c<0xa000),'old missing',len([c for c in want if c not in old and 0x3400<=c<0xa000]),os.path.getsize('/tmp/uk/font/out.woff2'),latin)
