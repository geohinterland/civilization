"""Subset Noto Serif TC (SIL OFL; static 400 and 700 from @expo-google-fonts/noto-serif-tc) to the characters the app uses."""
import glob,os
from fontTools.ttLib import TTFont
from fontTools import subset
A='/tmp/ar/app/arciv/'; t=set('ÄÖÜäöüßñÑáíóúÁÉÍÓÚ·ºªàâçéèêëîïôùûÿŸ’–„“ąěščřůžńłó')
for f in glob.glob(A+'**/*',recursive=True):
    if f.endswith(('.js','.json','.html','.css')): t|=set(open(f,encoding='utf-8').read())
os.makedirs(A+'fonts',exist_ok=True)
for w,n in((400,'400Regular'),(700,'700Bold')):
    f=TTFont(f'/tmp/ar/npm/package/{n}/NotoSerifTC_{n}.ttf'); c=f.getBestCmap(); want={ord(x) for x in t if ord(x)>=0x20}
    o=subset.Options(); o.layout_features=['kern','palt','locl','ccmp','liga']; o.flavor='woff2'; o.notdef_outline=True; o.hinting=False
    s=subset.Subsetter(o); s.populate(unicodes=want); s.subset(f); f.flavor='woff2'; p=A+f'fonts/usaciv-tc-{w}.woff2'; f.save(p)
    print(w,len(want),os.path.getsize(p),'missing',''.join(chr(x) for x in want if x not in c and 0x3400<=x<0xa000))
