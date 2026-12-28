"""Synthesize a checked read_math script into one MP3 with a sentence timeline."""
import argparse, hashlib, json, os, re, subprocess, tempfile, wave
from pathlib import Path
os.environ["HF_HUB_OFFLINE"]="1"
os.environ["OMP_NUM_THREADS"]="1"
import numpy as np
import onnxruntime as ort
from kokoro_onnx import Kokoro
def voice_spell(s):
    # Apply letter hints only within mathematics, never to the author's prose.
    forms={"eigh":"eigh","nu":"new","mu":"mew","phi":"fye","b":"bee","m":"em","n":"en","x":"ex","r":"are","z":"zee","w":"double you"}
    return re.sub(r"\b(?:nu|mu|phi|b|m|n|x|r|z|w)\b",lambda m:forms[m[0]],s)
def spoken(row,mode):
    if row["blocked"]:raise ValueError("Check blocked passage "+row["id"])
    s=""
    for piece in row["pieces"]:
        t=piece["prose"] if "prose" in piece else voice_spell(piece[mode])
        if s and t and s[-1].isalnum() and t[0].isalnum():s+=" "
        s+=t
    s=" ".join(s.split())
    s=re.sub(r"\bcf\.\s*§\s*(\d+),\s*(\d+)",r"compare section \1, item \2",s)
    s=s.replace("§","section ").replace("“","").replace("”","")
    return s
def segments(text):
    # Never send an excessively long string that could be silently truncated.
    for sentence in re.split(r"(?<=[.!?])\s+(?=[A-Z])|(?<=;)\s+(?=(?:and )?let )",text):
        sentence=sentence.strip()
        while len(sentence)>312:
            m=max(sentence.rfind(mark,0,254) for mark in ("; ",", ",": "))
            if m<70: raise ValueError("Add a safe pause before synthesis in "+sentence[:84])
            yield sentence[:m+1]
            sentence=sentence[m+2:]
        if sentence:yield sentence

def digest(p):
    with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def english_voices(folder):
    with np.load(folder/"voices-v1.0.bin",allow_pickle=False) as bank:
        return sorted(k for k in bank.files if re.fullmatch(r"[ab][fm]_[a-z0-9]+",k))
def render(data,folder,model,mode="listen",cache=None,voice="af_heart"):
    if voice not in english_voices(model):raise ValueError("Choose an installed English voice with --list-voices")
    lang="en-gb" if voice[0]=="b" else "en-us"
    if isinstance(data,dict):data=[data]
    tracks=[]
    for i,doc in enumerate(data):
        if doc["format"]!=1 or doc["language"]!="en":raise ValueError("Expected read_math format 1 English")
        if doc.get("intro"):tracks.append((i,"intro",doc["intro"]))
        for p in doc["paragraphs"]:
            if any("unresolved raised mark" not in msg for msg in p["flags"]):
                raise ValueError("Check passage flags before synthesis. "+p["id"]+" "+str(p["flags"]))
            tracks.extend((i,p["id"],line) for line in segments(spoken(p,mode)))
    if not tracks:raise ValueError("No passages")
    folder.mkdir(exist_ok=True,parents=True)
    if cache is None:cache=folder/"cache"
    cache.mkdir(exist_ok=True,parents=True)
    audio=folder/"listening.mp3"
    choices=[model/"q8.onnx",model/"voices-v1.0.bin"]
    cfg=[digest(f) for f in choices]+[voice,lang,0.95,0.135,0.32,ort.__version__]
    ko=None;timing=[];hits=0
    with tempfile.TemporaryDirectory() as temp:
        path=Path(temp)/"whole.wav"
        with wave.open(str(path),"wb") as file:
            file.setparams((1,2,24000,0,'NONE','not compressed'))
            for i,ref,txt in tracks:
                hint=data[i].get("name_ipa") if ref=="intro" else None
                if hint and not txt.startswith(data[i]['author']+". "):raise ValueError("Check introduction")
                key=hashlib.sha256(json.dumps([cfg,txt,hint] if hint else [cfg,txt]).encode()).hexdigest()
                fragment=cache/(key+".pcm")
                proof=fragment.with_suffix(".sha")
                if fragment.exists() and proof.exists() and proof.read_text()==digest(fragment):
                    samples=fragment.read_bytes();hits+=1
                else:
                    if ko is None:
                        opts=ort.SessionOptions();opts.intra_op_num_threads=4;opts.inter_op_num_threads=1
                        opts.add_session_config_entry("session.intra_op.allow_spinning","0")
                        session=ort.InferenceSession(str(choices[0]),sess_options=opts,providers=["CPUExecutionProvider"])
                        ko=Kokoro.from_session(session,str(choices[1]))
                    phrase=(hint+". "+ko.tokenizer.phonemize(txt[len(data[i]["author"])+2:],lang)) if hint else txt
                    y,hz=ko.create(phrase,is_phonemes=bool(hint),voice=voice,speed=.95,lang=lang,trim=True,clause_pause=.135,sentence_pause=.32)
                    if hz!=24000 or len(y)<3000 or not np.isfinite(y).all() or np.abs(y).max()<.03:raise ValueError("Audio check failed")
                    y*=min(.85/np.abs(y).max(),.10/np.sqrt(np.mean(np.square(y))))
                    samples=(y*32767).astype('<i2').tobytes()
                    fragment.write_bytes(samples);proof.write_text(digest(fragment))
                start=file.tell()
                file.writeframes(b"\0\0"*(9200 if ref=="intro" else 2400)+samples+b"\0\0"*(8000 if ref=="intro" else 6600))
                timing.append(dict(selection=i,ref=ref,start=round(start/24000,4),end=round(file.tell()/24000,4),tts=txt))
                print(i+1,ref,round(file.tell()/24000,1),txt[:36],flush=True)
        args=["ffmpeg","-v","error","-nostdin","-y","-i",str(path),"-c:a","libmp3lame","-b:a","112k","-metadata","title=Mathematics in English | AI narration","-metadata","comment=Kokoro "+voice+". See accompanying script for passage sources and credits."]
        authors=list(dict.fromkeys(d.get("author")for d in data if d.get("author")))
        if authors:args+=["-metadata","artist="+", ".join(authors)]
        subprocess.run(args+[str(Path(temp)/audio.name)],check=True)
        audio.write_bytes((Path(temp)/audio.name).read_bytes())
    meta=dict(mode=mode,config=cfg,audio=digest(audio),timeline=timing,cache_hits=hits)
    (folder/"timing.json").write_text(json.dumps(meta,indent=2,ensure_ascii=False),encoding="utf-8")
    print("Audio seconds",timing[-1]["end"],"cache hits",hits)
if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("script",type=Path,nargs="?");p.add_argument("--out",type=Path)
    p.add_argument("--list-voices",action="store_true");p.add_argument("--voice",default="af_heart")
    p.add_argument("--model",type=Path,required=True);p.add_argument("--mode",choices=("listen","detail"),default="listen")
    args=p.parse_args()
    if args.list_voices:
        print("\n".join(english_voices(args.model)));raise SystemExit(0)
    if not args.script or not args.out:p.error("Supply a script and --out, or use --list-voices")
    if args.out.exists() and any((args.out/s).exists() for s in ["listening.mp3","timing.json"]):p.error("Choose a new output directory")
    render(json.loads(args.script.read_text(encoding="utf-8")),args.out,args.model,args.mode,voice=args.voice)
