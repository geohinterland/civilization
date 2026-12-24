import zipfile,xml.etree.ElementTree as ET
T='{urn:oasis:names:tc:opendocument:xmlns:table:1.0}';O='{urn:oasis:names:tc:opendocument:xmlns:office:1.0}'
def sheets(f):
    root=ET.fromstring(zipfile.ZipFile(f).read('content.xml')); out={}
    for t in root.iter(T+'table'):
        rows=[]
        for r in t.iter(T+'table-row'):
            row=[]
            for c in r:
                if c.tag not in(T+'table-cell',T+'covered-table-cell'): continue
                n=int(c.get(T+'number-columns-repeated','1')); v=c.get(O+'value'); v=float(v) if v is not None else ' '.join(''.join(p.itertext()) for p in c)
                row+= [v]*(n if n<200 else 1)
            while row and row[-1]=='': row.pop()
            rr=int(r.get(T+'number-rows-repeated','1')); rows+=[row]*(rr if rr<50 else 1)
        out[t.get(T+'name')]=rows
    return out
