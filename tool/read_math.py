"""Local English speech scripts from a MathML expression or an EPUB/XHTML passage."""
from pathlib import Path
from copy import deepcopy
from functools import lru_cache
import argparse, hashlib, json, os, posixpath, re, sys, zipfile
from urllib.parse import unquote, urlsplit
from lxml import etree as ET

HERE = Path(__file__).resolve().parent
MC = Path(os.environ.get("MATHCAT_HOME", HERE / "models" / "mc")).resolve()
if not (MC/"Rules").is_dir():
    raise SystemExit("Set MATHCAT_HOME to the directory containing the MathCAT Python library and Rules.")
sys.path.insert(0,str(MC))
import libmathcat_py as mc
mc.SetRulesDir(str(MC/"Rules"))
mc.SetPreference("Language","en")
mc.SetPreference("SpeechStyle","ClearSpeak")
mc.SetPreference("ClearSpeak_Fractions","GeneralEndFrac")
mc.SetPreference("ClearSpeak_Paren","Auto")
M = "{http://www.w3.org/1998/Math/MathML}"
XMLLANG = "{http://www.w3.org/XML/1998/namespace}lang"
LANG = "en"
PRIMES = {"′","″","‴","⁗"}
ROLES = {"index","power","label","derivative","unknown","prime"}
ROMAN = {s:str(i) for i,s in enumerate(("I","II","III","IV","V","VI","VII","VIII","IX","X"),1)}

def normal(s): return " ".join(s.split())
def sha(b): return hashlib.sha256(b).hexdigest()
def serialize(x): return ET.tostring(x,encoding="utf-8",with_tail=False)
def tag(x): return ET.QName(x).localname if isinstance(x.tag,str) else ""
def chars(x): return "".join(x.itertext()).strip()
def parse(data):
    parser=ET.XMLParser(load_dtd=False,resolve_entities=False,no_network=True,remove_comments=True,remove_pis=True)
    tree=ET.fromstring(data,parser)
    if any(isinstance(n,ET._Entity) for n in tree.iter()): raise ValueError("Unresolved entity in input")
    return tree
def group(seq):
    return len(seq)==3 and tag(seq[0])==tag(seq[2])=="mo" and chars(seq[0])=="(" and chars(seq[2])==")"
def atom(n):
    return tag(n) in ("mi","mn") and len(n)==0 and bool(chars(n))
def compact(x):
    y=deepcopy(x)
    ET.cleanup_namespaces(y)
    return serialize(y).decode()

@lru_cache(maxsize=16384)
def engine(xml):
    # The cache sees the actual role annotations. All preferences stay fixed.
    mc.SetMathML(xml)
    s=normal(mc.GetSpokenText()).replace("open paren ","open parenthesis ").replace("close paren ","close parenthesis ")
    s=re.sub(r"\b(open|close) paren\b",r"\1 parenthesis",s)
    s=re.sub(r"\bcap ([a-z])\b",r"capital \1",s)
    s=s.replace("greater than over equal to","greater than or equal to").replace("less than over equal to","less than or equal to")
    if not s: raise ValueError("No speech from MathCAT")
    return s
def submath(seq):
    x=ET.Element(M+"math",nsmap={None:M[1:-1]})
    for n in seq: x.append(deepcopy(n))
    return x
def annotate(tree,roles,detail,roman=False):
    for node,role in zip(tree.iter(M+"msup"),roles,strict=True):
        base,top=node
        if role=="prime" and tag(base)!="msub": continue
        while tag(top)=="mrow" and len(top)==1 and not (top.text or "").strip() and not (top[0].tail or "").strip():
            clean=deepcopy(top[0])
            node.replace(top,clean)
            top=clean
        wrapped=tag(top)=="mrow" and group(top) and atom(top[1])
        if (not detail and role=="index" and len(tree)==1 and node.getparent() is tree and
            tag(top)=="mrow" and len(top)==4 and tag(top[0])==tag(top[3])=="mo" and
            chars(top[0])=="(" and chars(top[3])==")" and tag(top[1])=="mn" and
            tag(top[2])=="mi" and atom(top[1]) and atom(top[2])):
            del top[3];del top[0]
        if wrapped:
            clean=deepcopy(top[1])
            node.replace(top,clean)
            top=clean
        if detail or role in ("unknown","prime"):
            phrase="superscript_parenthesized" if wrapped else "superscript"
        elif role=="power":
            if tag(top)=="mn" and chars(top) in ("2","3"): continue
            if not atom(top): continue # preserve MathCAT's grouping of complex exponents
            phrase="to_the_power_of"
        else:
            phrase={"label":"with_label","index":"with_index","derivative":"derivative_of_order"}[role]
            if roman and role in ("label","index") and chars(top) in ROMAN and tag(top) in ("mi","mtext"):
                top.set("intent",ROMAN[chars(top)])
        node.set("intent","_"+phrase+":infix($base,$tag)")
        base.set("arg","base")
        top.set("arg","tag")
    return engine(compact(tree))

def formula(node,decision=None):
    """No mutation of the given tree. A missing decision uses neutral speech."""
    if tag(node)!="math" or node.tag!=M+"math":
        raise ValueError("Expected namespace-qualified MathML")
    if any("intent" in n.attrib or "arg" in n.attrib for n in node.iter()):
        raise ValueError("Existing intent needs separate interpretation")
    if node.xpath(".//*[local-name()='annotation' or local-name()='annotation-xml']"):
        raise ValueError("Use the presentation branch explicitly")
    if node.xpath(".//*[local-name()='mmultiscripts' or local-name()='merror' or local-name()='mglyph' or local-name()='maction' or local-name()='menclose' or local-name()='mphantom']"):
        raise ValueError("Requires separate reading of this construct")
    node=deepcopy(node)
    for n in list(node.iter(M+"msubsup",M+"munderover",M+"mover",M+"munder")):
        if len(n)!=(3 if tag(n) in ("msubsup","munderover") else 2):
            raise ValueError("Malformed combined script or accent")
        if chars(n[0]) in ("∑","∏","∫","⋃","⋂","lim"):continue
        if tag(n)!="msubsup" or tag(n[0])!="mi" or not atom(n[0]):
            raise ValueError("Unclassified combined script or accent")
        # Work only on the speech copy. Give each script a separate spoken marker.
        low=ET.Element(M+"msub")
        low.append(n[0]); low.append(n[0])
        n.insert(0,low); n.tag=M+"msup"
    sups=list(node.iter(M+"msup"))
    if any(len(s)!=2 or s.find(".//"+M+"msup") is not None for s in sups):
        raise ValueError("Nested or malformed raised mark")
    def prime(top):
        while tag(top)=="mrow" and len(top)==1:top=top[0]
        return chars(top) in PRIMES and tag(top)=="mo"
    inferred=["prime" if prime(n[1]) else "unknown" for n in sups]
    roles=decision.get("roles",inferred) if decision else inferred
    if not isinstance(roles,list) or len(roles)!=len(sups) or any(t not in ROLES for t in roles):
        raise ValueError("Wrong number or type of superscript decisions")
    if any((r=="prime")!=(i=="prime") for r,i in zip(roles,inferred)):
        raise ValueError("Preserve visible prime marks")
    detail=annotate(deepcopy(node),roles,True)
    listen=annotate(deepcopy(node),roles,False,bool(decision and decision.get("roman")))
    flags=["unresolved raised mark"] if "unknown" in roles else []
    kind=decision.get("meaning") if decision else None
    if kind=="endpoints":
        if len(node)!=5 or not group([node[0],node[2],node[4]]) or tag(node[2])!="mo" or chars(node[2])!="…" or sups:
            raise ValueError("Endpoint reading requires (a … b) with no superscripts")
        left,right=[engine(compact(submath([n]))) for n in (node[1],node[3])]
        listen="from "+left+" to "+right
    elif kind is not None:
        raise ValueError("Unknown notation rule")
    elif group(node) and atom(node[1]) and not any(node[i].get("intent") for i in [0,2]):
        # A standalone group can be a number, ideal, or generated subgroup.
        if decision and decision.get("redundant_group") is True:
            listen=engine(compact(submath([node[1]])))
    elif decision and decision.get("redundant_group"):
        raise ValueError("Only a standalone one-atom group can be simplified")
    elif len(node)==1 and tag(node[0])=="mo" and chars(node[0]) in ("…","⋯"):
        listen="and so on"
    if len(node)==2 and atom(node[0]) and tag(node[1])=="mo" and chars(node[1]) in ("…","⋯"):
        listen=re.sub(r"dot dot dot$","and so on",listen)
    listen=listen.replace("is equal to","equals").replace("end sub;","end subscript,").replace(" end sub "," end subscript ")
    listen=re.sub(r"\bend sub$","end subscript",listen)
    if re.search(r"\b(power|squared|cubed)\b",listen) and "power" not in roles and "power" not in chars(node).lower():
        raise ValueError("Unexpected power reading")
    return dict(listen=listen,detail=detail,roles=roles,flags=flags)

def safe_part(name):
    u=urlsplit(name)
    if u.scheme or u.netloc: raise ValueError("External resource")
    return unquote(u.path)
def section(path,part=None):
    if path.suffix.lower()!=".epub":
        if part: raise ValueError("Use --part for EPUB only")
        data=path.read_bytes()
        return path.name,data
    with zipfile.ZipFile(path) as book:
        def entry(n):
            if book.getinfo(n).file_size>32000000: raise ValueError("Source member over 32 MB")
            return book.read(n)
        opf=parse(entry("META-INF/container.xml")).find(".//{*}rootfile").get("full-path")
        pkg=parse(entry(opf))
        files={i.get("id"):posixpath.normpath(posixpath.join(posixpath.dirname(opf),safe_part(i.get("href")))) for i in pkg.findall(".//{*}item") if i.get("media-type")=="application/xhtml+xml"}
        order=[files[n.get("idref")] for n in pkg.findall(".//{*}itemref") if n.get("idref") in files]
        if part is None: return order
        matches=[n for n in order if part==n or part==Path(n).stem]
        if len(matches)!=1: raise ValueError("Choose one exact spine member. Use --list to see names.")
        return matches[0],entry(matches[0])

def language(x):
    return next((v for a in [x,*x.iterancestors()] if (v:=a.get("lang") or a.get(XMLLANG))),"en").lower().split("-")[0]
def blocks(root,ids):
    if ids:
        index={}
        for el in root.iter():
            key=el.get("id")
            if key in ids:
                if key in index: raise ValueError(f"Duplicate requested ID {key}")
                index[key]=el
        if set(index)!=set(ids) or len(index)!=len(ids):
            raise ValueError(f"Missing or repeated selection {set(ids)-set(index)}")
        return [index[k] for k in ids]
    if tag(root)=="math": return [root]
    # Leaf blocks in document order. Refuse an incomplete extraction of implicit content.
    body=root.find("{*}body") if tag(root)=="html" else root
    if body is None: raise ValueError("Missing XHTML body")
    picked=[]
    def walk(el):
        if tag(el) in ("p","h1","h2","h3","h4","h5","h6","pre","figcaption","dt","math"):
            picked.append(el);return
        if tag(el) in ("style","script","hr","br"):return
        if tag(el) in ("ul","ol","li","dd","table","figure","svg","img"):
            picked.append(el);return
        if (el.text or "").strip() or any((n.tail or "").strip() for n in el):
            picked.append(el);return
        for n in el:walk(n)
    walk(body)
    return picked

def join_pieces(pieces,mode):
    text=""
    for item in pieces:
        s=item["prose"] if "prose" in item else item[mode]
        if text and s and text[-1].isalnum() and s[0].isalnum():text+=" "
        text+=s
    return normal(text)
def convert(path,part=None,ids=(),decisions=None):
    decisions={} if decisions is None else decisions
    result=section(path,part)
    if not isinstance(result,tuple):raise ValueError("Give an EPUB --part. Use --list first.")
    member,source=result
    root=parse(source)
    if not tag(root) in ("html","math","body","p","div","section"):raise ValueError("Use XHTML or MathML")
    source_hash=sha(source)
    paragraphs=[];consumed=set();stops=0;unknown=0;count=0
    before=engine.cache_info()
    for seq,p in enumerate(blocks(root,ids),1):
        ref=p.get("id") or f"block-{seq}"
        if language(p)!="en":raise ValueError("Choose English content. Received "+language(p)+" at "+ref)
        row=dict(id=ref,pieces=[],flags=[],skipped_markers=[])
        pieces=row["pieces"];ordinal=0
        def prose(s):
            if not s:return
            if pieces and "prose" in pieces[-1]:pieces[-1]["prose"]+=s
            else:pieces.append(dict(prose=s))
        def visit(n):
            nonlocal count,ordinal,unknown,stops
            name=tag(n)
            if name in ("script","style"):return
            # Markers specific to the bilingual EPUBs. Keep tails, exclude page and language controls.
            if (name=="a" and n.get("class")=="lg" and re.fullmatch(r"[a-zA-Z]{2,3}",chars(n)) and n.get("href")) or (name=="span" and n.get("class")=="pg" and re.fullmatch(r"\[[^\]]+\]",chars(n))):
                row["skipped_markers"].append(chars(n));return
            if name=="math":
                ordinal+=1;count+=1
                xml=compact(n)
                # Full XHTML digest scopes the definition, even when two formulas match.
                key=sha(json.dumps([source_hash,member,ref,ordinal,xml],ensure_ascii=False).encode())
                dec=decisions.get(key)
                if dec is not None:
                    if not isinstance(dec,dict) or not normal(dec.get("evidence","")) or set(dec)-{"evidence","roles","meaning","redundant_group","roman"}:
                        raise ValueError("Every decision requires evidence and known fields")
                    consumed.add(key)
                item=dict(key=key,number=ordinal,mathml=xml)
                try:
                    item.update(formula(n,dec))
                except (ValueError,RuntimeError) as err:
                    if dec is not None:raise
                    item.update(listen=None,detail=None,flags=["Stop. "+str(err)[:160]])
                    stops+=1
                if dec is not None:item["evidence"]=dec["evidence"]
                if item.get("roles") and "unknown" in item["roles"]:unknown+=1
                row["flags"].extend(f"{ordinal}. {s}" for s in item["flags"])
                pieces.append(item);return
            if name=="a" and (n.get("{http://www.idpf.org/2007/ops}type")=="noteref" or "fn" in n.get("class","").split()):
                row["flags"].append("Check note reference "+chars(n));prose(" note "+chars(n));return
            if name in ("img","svg","table","figure","object","ul","ol","li","dd","ruby","sup","sub","pre","video","audio","canvas","iframe","input"):
                row["flags"].append("Stop. Check "+name+" content separately")
                stops+=1;return
            if name=="br":prose(" ")
            if language(n)!="en":row["flags"].append("Check language switch at "+name)
            prose(n.text)
            for child in n:
                visit(child);prose(child.tail)
        visit(p)
        if not pieces and not row["flags"]:continue
        row["blocked"]=any("Stop." in f for f in row["flags"])
        for mode in ["listen","detail"]:
            row[mode]=None if row["blocked"] else join_pieces(pieces,mode)
        if row["listen"] or row["flags"]:paragraphs.append(row)
    if consumed!=set(decisions):raise ValueError("Stale, unknown or out-of-selection decision. Recheck source and paragraph.")
    if not paragraphs:raise ValueError("Empty selection")
    after=engine.cache_info()
    return dict(format=1,member=member,source_sha256=source_hash,language="en",mathcat=mc.GetVersion(),
                report=dict(blocks=len(paragraphs),formulas=count,neutral_formulas=unknown,stops=stops,
                            calls=after.misses-before.misses,cache_hits=after.hits-before.hits),
                paragraphs=paragraphs)

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input",type=Path)
    parser.add_argument("--list",action="store_true",help="Show XHTML names in the EPUB reading order")
    parser.add_argument("--part",help="EPUB member path or stem")
    parser.add_argument("--id",action="append",default=[],help="Selected block ID. Repeat to set reading order.")
    parser.add_argument("--roles",type=Path,help="Local JSON object keyed by occurrence digest")
    parser.add_argument("--out",type=Path,help="Speech script JSON to create")
    a=parser.parse_args()
    if a.list:
        if a.input.suffix.lower()!=".epub":parser.error("--list needs an EPUB")
        print("\n".join(section(a.input)));return
    if not a.out:parser.error("--out is required")
    if a.out.exists():parser.error("Choose a new output file")
    data=convert(a.input,a.part,a.id,json.loads(a.roles.read_text(encoding="utf-8-sig")) if a.roles else {})
    with a.out.open("x",encoding="utf-8") as f:json.dump(data,f,ensure_ascii=False,indent=2)
    print(json.dumps(data["report"]))
    if data["report"]["stops"]:raise SystemExit(2)
if __name__=="__main__":main()
