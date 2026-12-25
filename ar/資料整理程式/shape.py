"""department polygons in the map plane; the 15 communes of Buenos Aires City are dissolved into one unit"""
from common import *; import pandas as pd,geopandas as gpd,shapely; from names import P2Z,R
a=pd.read_pickle(OUT+'cod.pkl')
def tr(q): return shapely.transform(q,lambda a:np.c_[proj(a[:,0],a[:,1])])
rows=[]
cf=a[a.adm1_pcode=='ARG.001']; rows.append(dict(code='02000',name='布宜諾斯艾利斯市',nom='Ciudad Autónoma de Buenos Aires',dep='02',km2=float(cf.area_sqkm.sum()),geometry=tr(shapely.union_all(cf.geometry.make_valid()))))
for r in a[a.adm1_pcode!='ARG.001'].itertuples(): c=r.adm2_srcid[3:]; rows.append(dict(code=c,name=P2Z[r.adm2_pcode],nom=r.adm2_name,dep=c[:2],km2=float(r.area_sqkm),geometry=tr(shapely.make_valid(r.geometry)).buffer(0)))
g=gpd.GeoDataFrame(rows,geometry='geometry').sort_values('code').reset_index(drop=True); assert g.code.is_unique; g.to_pickle(OUT+'arr.pkl')
print(len(g),g.km2.sum(),(g.geometry.area.sum()/1e6),g.total_bounds,set(P2Z)-set(a.adm2_pcode)); print(g[g.dep=='94'][['code','nom','km2']].values.tolist())
for r in g.itertuples(): print(r.code,r.nom,r.name,sep='|',end='; ')
