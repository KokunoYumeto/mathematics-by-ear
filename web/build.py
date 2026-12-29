"""Build self-contained players and the bilingual EPUB with Python 3, offline."""
from pathlib import Path
import json,re,zipfile,base64,hashlib
source=Path(__file__).resolve().parent
docs=source.parent/'docs'
def js(obj):
    return json.dumps(obj,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')
def insert(m):
    key=m[1]
    if key=='PLAYER_HASH':
        return hashlib.sha256((docs/'player.html').read_bytes()).hexdigest()
    if key=='NOTICES':
        from html import escape
        return escape("\n\n".join(label+"\n"+(source/'vendor'/fn).read_text(encoding="utf-8") for label,fn in [("fflate 0.8.2","fflate.LICENSE"),("Speech Rule Engine 4.1.6 · Volker Sorge and contributors","speech-rule-engine.LICENSE")]))
    if key=='MAPS':
        return js({v:(source/'vendor'/(v+'.json')).read_text(encoding="utf-8") for v in ('base','en')})
    if key=='READINGS':
        rows=json.loads((source/'readings.json').read_text(encoding='utf-8'))
        catalog=json.loads((source.parent/'samples/catalog.json').read_text(encoding='utf-8'))
        for row,rec in zip(rows,catalog,strict=True):
            row['bookHash']=rec['book_sha256']
            row['chapterPath']=rec['member']
        return js(rows)
    if key.startswith("audio/"):
        return "data:audio/mpeg;base64,"+base64.b64encode((docs/key).read_bytes()).decode('ascii')
    return (source/key).read_text(encoding='utf-8')
def build():
    for slug in ('player','comparison','index'):
        text=(source/(slug+'.template.html')).read_text(encoding='utf-8')
        page=re.sub(r'@@([a-zA-Z0-9_./-]+)@@',insert,text)
        (docs/(slug+'.html')).write_bytes(page.encode())
    folder=source/'epub'
    with zipfile.ZipFile(docs/'Cantor-listen.epub','w') as archive:
        def entry(name,s,method=zipfile.ZIP_DEFLATED):
            z=zipfile.ZipInfo(name,(2026,12,28,17,51,0))
            archive.writestr(z,s,compress_type=method)
        entry('mimetype',b'application/epub+zip',zipfile.ZIP_STORED)
        for n in ('META-INF/container.xml','META-INF/OFL-STIX-Two-Math.txt','EPUB/package.opf','EPUB/nav.xhtml','EPUB/en.xhtml','EPUB/de.xhtml','EPUB/sources.xhtml','EPUB/math.otf','EPUB/sample.css','EPUB/time.smil'):
            entry(n,(folder/n).read_bytes())
        entry("EPUB/read.mp3",(docs/"audio/Cantor-diagonal.mp3").read_bytes())
    assets=['index.html','icon-192.png','icon-512.png','app.webmanifest','phone.html']
    h=hashlib.sha256()
    for n in assets:h.update((docs/n).read_bytes())
    sw=(source/'offline.js').read_text(encoding="utf-8")
    (docs/'sw.js').write_bytes(sw.replace('@@VERSION@@',h.hexdigest()[:16]).replace('@@ASSETS@@',js(assets)).encode())
if __name__=="__main__":build()
