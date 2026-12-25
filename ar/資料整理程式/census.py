"""INDEC 2022 census workbooks (24 provinces x tables) -> out/census.json, one record per INDEC department code"""
import json,re,unicodedata,collections,sys
from concurrent.futures import ProcessPoolExecutor as PX
from python_calamine import CalamineWorkbook as WB
X='/tmp/ar/raw/x/'; nk=lambda s:re.sub(r'[^a-z0-9]','',unicodedata.normalize('NFD',str(s).lower()).encode('ascii','ignore').decode())
def nm(v): return float(v) if isinstance(v,(int,float)) else 0.0 if str(v).strip() in('-','///','','.') else None
def cd(v):
    s=re.sub(r'\.0$','',str(v).replace('\xa0','').strip()); return s.zfill(5) if s.isdigit() and 4<=len(s)<=5 else None
def sheets(k,t):
    w=WB.from_path(f'{X}{k}_{t}.xlsx'); o=[]
    for s in w.sheet_names:
        if re.match(r'(cuadro|cobertura|previsi)',s.lower()): 
            try: o.append((s.replace('\xa0',' '),w.get_sheet_by_name(s).to_python()))
            except BaseException as e: print('ERR',k,t,s,str(e)[:60])
    return o
def flat(k,t):
    o={}
    for s,r in sheets(k,t):
        for x in r:
            c=cd(x[0])
            if c and c not in o: o[c]=[nm(v) for v in x[2:]]
    return o
def prov(k):
    O=collections.defaultdict(dict); LOG=[]
    e1=[]; 
    for s,r in sheets(k,'est_1'):
        for x in r:
            c=cd(x[0])
            if c and c not in [a for a,_ in e1]: e1.append((c,str(x[1]).strip()))
            if c: O[c]['p10'],O[c]['p22'],O[c]['name']=nm(x[2]),nm(x[3]),str(x[1]).strip()
    codes=[c for c,_ in e1]
    def put(t,f):
        q=flat(k,t); m=[c for c in codes if c not in q]
        if m: LOG.append((t,'missing',m))
        for c,v in q.items():
            if c in O: O[c].update(f(v))
            else: LOG.append((t,'extra',c))
    put('est_6',lambda v:dict(med=v[0])); put('salud_1',lambda v:dict(hc=v[:4])); put('prevision_3',lambda v:dict(pen=v[:7]))
    put('hogares_4',lambda v:dict(fuel=v[:7])); put('hogares_6',lambda v:dict(ten=v[:10])); put('vivienda_1',lambda v:dict(occ=v[:10])); put('vivienda_3',lambda v:dict(typ=v[:8]))
    put('migraciones_1',lambda v:dict(born=v[:4])); put('actividad_economica_1',lambda v:dict(act=v[:5])); put('poblacion_afrodescendiente_7',lambda v:dict(afro=v[:2])); put('fecundidad_1',lambda v:dict(fec=v[:8]))
    if k==2:
        for r in sheets(k,'fecundidad_1')[0][1]:
            m=re.match(r'\s*(\d{5})\s',str(r[0]).replace('\xa0',' '))
            if m: O[m.group(1)]['fec']=[nm(v) for v in r[1:9]]
    def dept(t,f):
        S=[]
        for s,r in sheets(k,t):
            m=re.search(r'\.(\d+)$',s.strip()); parts=re.findall(r'\d+',s)
            if len(parts)>=3: S.append((int(parts[2]),r))
        S.sort(key=lambda z:z[0])
        if len(S)!=len(codes): LOG.append((t,'sheets',len(S),len(codes)))
        names={nk(n):c for c,n in e1}
        names.update({'coroneldemarinalrosales':'06182','lezana':'06466','nuevedejulio':'06588'} if k==2 else {}); got={}; un=[]
        for i,r in S:
            if i==0: continue
            ti0=nk(' '.join(str(v) for x in r[:3] for v in x)); hit=[c for n,c in names.items() if re.search('(partidode|partidodel|departamento|depto|comuna|partido)(de)?'+n+'(total|pobl|hoga|viv|$)',ti0)]
            hit=max(hit,key=lambda c:len(nk(O[c]['name']))) if hit else None
            if hit and hit not in got: got[hit]=r
            else: un.append((i,r,ti0))
        left=[c for c in codes if c not in got]
        for i,r,t0 in un:
            j=codes[i-1] if 0<i<=len(codes) else None
            c=left[0] if len(left)==1 and len(un)==1 else j if j in left else None
            if len(un)!=len(codes): LOG.append((t,i,'unmatched',t0[60:170],'->',c and O[c]['name'],len(left)))
            if c: got[c]=r
        for c,r in got.items(): O[c].update(f(r))
        if len(got)<len(codes): LOG.append((t,'short',[O[c]['name'] for c in codes if c not in got][:6]))
    lab=lambda x:str(x[0]).strip() or str(x[1]).strip()
    def block(r):   # rows of first (both sexes) block
        o=[];on=False
        for x in r:
            a=nk(x[0])
            if a=='total' and not on: on=True; o.append(x); continue
            if on:
                if a in('mujerfemenino','varonmasculino') or a.startswith(('fuente','nota','mujer','varon')) or (a=='total'): break
                o.append(x)
        return o
    def ages(r):
        a={}
        for x in block(r):
            m=re.match(r'^(\d+)-(\d+)$',str(x[0]).strip()); z=re.match(r'^(\d+) y m',str(x[0]).strip()); 
            if m or z: a[(m or z).group(1)]=nm(x[1])
        return dict(tot=nm(block(r)[0][1]),age=a)
    dept('est_4',ages)
    dept('hogares_2',lambda r:(lambda b:dict(wat=[nm(b[0][1]),nm(b[0][2]),nm(next(x for x in b if nk(x[0]).startswith('redpublica'))[1]),nm(next(x for x in b if nk(x[0]).startswith('redpublica'))[2])]))(block(r)))
    dept('hogares_3',lambda r:(lambda b:dict(sew=[nm(b[0][2]),nm(next(x for x in b if nk(x[0]).startswith('aredpublica'))[2])]))(block(r)))
    dept('hogares_7',lambda r:(lambda b:dict(net=[nm(b[0][1]),nm(b[0][2]),nm(b[0][3]),nm(b[0][6])]))(block(r)))
    def edu(r):
        h=next(x for x in r if any(nk(v).startswith('sininstr') for v in x)); s=[0]*26; al=[0]*26
        for x in block(r):
            m=re.match(r'^(\d+)(-(\d+)| y m)',str(x[1]).strip())
            if m and (m.group(3) or ' y m' in m.group(0)) and int(m.group(1))>=25:
                for i,v in enumerate(x[2:28]): s[i]+=nm(v) or 0
        return dict(edu=s,edh=[nk(v)[:12] for v in h[2:]])
    dept('educacion_3',edu)
    def ed1(r):
        s=[0]*4; q=[0]*4
        for x in block(r):
            m=re.match(r'^(\d+)(-(\d+)| y m)',str(x[1]).strip())
            if m and int(m.group(1))>=25:
                for i in range(4): s[i]+=nm(x[2+i]) or 0
            if m and m.group(1)=='15':
                for i in range(4): q[i]+=nm(x[2+i]) or 0
        return dict(ed1=s,ed15=q)
    dept('educacion_1',ed1)
    def act(r):
        o={}
        for x in block(r):
            if nk(x[0])=='total': o['Total']=[nm(v) for v in x[2:9]]
            elif str(x[1]).strip(): o[nk(x[1])[:40]]=nm(x[2])
        return dict(ind=o)
    dept('actividad_economica_6',act)
    dept('poblacion_indigena_1',lambda r:dict(indi=nm(block(r)[0][1])))
    dept('migraciones_4',lambda r:(lambda x:dict(mov=[nm(v) for v in x[2:7]]))(block(r)[0]))
    return k,dict(O),LOG
if __name__=='__main__':
    R={}
    with PX(4) as p:
        for k,o,l in p.map(prov,range(1,25)):
            R|=o; print(k,len(o),l[:8] if l else '',len(l))
    json.dump(R,open('/tmp/ar/out/census.json','w'),ensure_ascii=False); print(len(R)); v=R['10007']; print(v)
