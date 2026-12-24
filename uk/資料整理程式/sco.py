"""Scotland Census 2022: the open files list data zones only. Zones are numbered council by council in alphabetical
order, so council blocks are cut where the running population matches the published council totals."""
import sys; sys.path.insert(0,'/tmp/uk/py')
from common import *
import csv,glob
from python_calamine import CalamineWorkbook as C
def dz(t):
    out=collections.defaultdict(dict)
    f=[g for g in glob.glob(RAW+'dz/*') if f'Table {t} - ' in g][0]
    for r in csv.reader(open(f,encoding='utf-8-sig',errors='replace')):
        if r and r[0].startswith('S010') : 
            v=r[-1] if r[-1]!='' else r[-2]
            k=[x for x in r[1:] if x!=''][:-1]
            out[r[0]]['|'.join(k)]=int(v.replace(',','').replace('-','0') or 0)
    return out
w=C.from_path(RAW+'scod.xlsx')
T=collections.defaultdict(int); N={}
for r in w.get_sheet_by_name('Table 1').to_python()[5:]:
    if str(r[1]).startswith('S12') and r[3]=='All people' and r[4]=='All ages': T[r[1]]+=int(r[5]); N[r[1]]=r[0]
print(len(T),sum(T.values()))
age=dz('UV103'); Z=sorted(age); 
tot=np.array([age[z]['All people'] for z in Z]); u1=np.array([age[z].get('Under 1',0) for z in Z])
print(len(Z),tot.sum(),u1.sum())
base=tot if abs(tot.sum()-sum(T.values()))<abs((tot-u1).sum()-sum(T.values())) else tot-u1
cum=np.r_[0,np.cumsum(base)]
order=sorted(T,key=lambda c:N[c].replace('&','and').lower())
c=0;M={};worst=0
f=base.sum()/sum(T.values())
i0=0
for k in order:
    c+=T[k]*f; i=int(np.argmin(abs(cum-c))); e=cum[i]-c; worst=max(worst,abs(e))
    print(f'{N[k]:22s} zones {i-i0:4d} blockpop {cum[i]-cum[i0]:7d} council {T[k]:7d} err {e:7.0f}')
    for z in Z[i0:i]: M[z]=k
    i0=i
print('worst',worst)
json.dump(M,open(OUT+'dzmap.json','w'))
