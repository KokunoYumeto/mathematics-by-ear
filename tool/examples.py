"""Build six examples from known EPUB source documents, with checked scope."""
import read_math as r
from pathlib import Path
import sys,json,hashlib
# The last two examples with mathematical conventions deliberately include a role decision.
ITEMS=[
("Kummer_","en-1",17,"Ernst Eduard Kummer","The four cases","Theorem 3 in the first paper. Listen for the one form that permits cases one, two and four.","kummer","f9a9bc95e54d092ef1dae841313f7f2bc2d5b138876063f962d2b1c7f2dcc0c7"),
("Frobenius_","en-F01",8,"Georg Frobenius","Convergence","Opening paper on expansions in series. Listen for the assumption he makes about the sum.","frobenius","fc238f6299d2a2bf9a12138eb3478d2c6643fb28a6ee54cc97c737a31b4d4a61"),
("Klein_","en-1-1-1",5,"Felix Klein and Robert Fricke","Symmetric functions","Elliptic modular functions, volume I. The authors ask which combinations of roots to look for.","klein-fricke","47ec3e051c3645e5920458419882c5cef94b5ed82836611fbe8ed64cde3ba09e"),
("Dedekind_P","en-E52",15,"Richard Dedekind","The plan of proof","The Eulerian integrals paper. Listen for when he intends to go into detail.","dedekind-papers","cf1c8ff10de0737f4ae704ceb4db5e306ca2a70de1feadbe1b7faaff80c7b327"),
("Dedekind_I","en-V71",27,"Richard Dedekind","A rational power","Tenth Supplement. Dedekind specifies six paragraphs earlier that here he calls all algebraic integers simply integers.","dedekind-ideals","759bd234399f87765f16929798d5ea9b06148850a9ec3340f316c571b10ed707"),
("Cantor_","en-C84",57,"Georg Cantor","An indexed variable","After theorem F. Cantor names a family of variables. Listen for which endpoints are included.","cantor","c021efbb704a3514bdfe611da918f71aff894479ed63cd96c456454f472d942b")
]
def dump(name,d):
 (r.HERE/name).write_text(json.dumps(d,ensure_ascii=False,indent=2),encoding="utf-8")
def prepare(books):
 out=[]
 for prefix,part,num,author,title,note,edition,h in ITEMS:
    p,=books.glob(prefix+"*original*epub")
    ids=[part+"-p"+str(num)]
    baseline=r.convert(p,part,ids)
    if baseline["source_sha256"]!=h:raise ValueError("Source changed, recheck "+p.name)
    symbols={m["number"]:m for m in baseline["paragraphs"][0]["pieces"]if "number"in m}
    decisions={}
    if part=="en-C84":
        for i in (4,9):decisions[symbols[i]["key"]]=dict(roles=["index"],evidence="Cantor, 1878, after F, paragraphs 56–57. These raised arguments select auxiliary variables with separately prescribed intervals.")
        for i in (2,6,10):decisions[symbols[i]["key"]]=dict(meaning="endpoints",evidence="This sentence explicitly specifies the interval and treats inclusion of its endpoints separately. Preserve the surrounding wording.")
    if part=="en-V71":
        decisions[symbols[3]["key"]]=dict(roles=["power"],evidence="Dedekind, Tenth Supplement, paragraphs 21 and 25–27. Positive rational power after the root argument for algebraic integers.")
    if decisions:dump(part+".roles.json",decisions)
    c=r.convert(p,part,ids,decisions)
    row=c["paragraphs"][0]
    assert not row["flags"],row["flags"]
    print(author,row["listen"])
    c.update(title=title,author=author,context=note,url="https://github.com/KokunoYumeto/modern-latex-manuscripts/tree/main/editions/"+edition,source=p.name)
    intro=author+". "+title+"."
    if part=="en-V71":intro+=" Here, integer means algebraic integer."
    c["intro"]=intro
    # Name hints apply to these spoken introductions only.
    c["name_ipa"]={"Ernst Eduard Kummer":"ˈɛɹnst ˈeɪduːɑɹt kˈʊmɚ",
                   "Georg Frobenius":"ɡˈeɪɔɹɡ fɹoʊbˈeɪniəs",
                   "Felix Klein and Robert Fricke":"fˈeɪlɪks klˈaɪn ænd ɹˈɑːbɚt fɹˈɪkə",
                   "Richard Dedekind":"ɹˈɪtʃɚd dˈeɪdəkɪnt",
                   "Georg Cantor":"ɡˈeɪɔɹɡ kˈæntɔɹ"}[author]
    out.append(c)
 dump("selections.json",out)
if __name__=="__main__":prepare(Path(sys.argv[1]))
