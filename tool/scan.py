import read_math as r
from pathlib import Path
import collections,json,zipfile
def inspect(books):
    stats=[]
    for prefix,name in [('Cantor_','en-C84'),('Cantor_','en-J01'),('Dedekind_I','en-V71'),('Dedekind_P','en-E52'),('Frob','en-F01'),('Kummer_','en-1'),('Klein_','en-1-1-1')]:
        p=next(books.glob(prefix+'*original*epub'))
        data=r.convert(p,name)
        tree=r.parse(r.section(p,name)[1])
        tot=len(list(tree.iter(r.M+'math')))
        flags=collections.Counter()
        for row in data["paragraphs"]:
            for f in row["flags"]:flags[f.split("Stop. ")[-1] if "Stop." in f else "neutral" if "raised mark" in f else "other check"]+=1
        stats.append(dict(book=p.name,section=name,sha=data["source_sha256"],**data["report"],total_in_source=tot,issues=flags,passages_with_stop=sum(row["blocked"]for row in data["paragraphs"])))
        print(name,data["report"],'source',tot,'issues',flags.most_common(5),flush=True)
    (r.HERE/'scan.json').write_text(json.dumps(stats,ensure_ascii=False,indent=2),encoding='utf-8')
if __name__=="__main__":
    import sys
    inspect(Path(sys.argv[1]))
