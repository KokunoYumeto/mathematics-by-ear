"""Small adapters for the DAISY MathCAT Python library. Spoken copy only.
Source MathML stays untouched. No text replacements in the input EPUB.
Specific readings use the passage keys and checks in roles.py."""
from pathlib import Path
import os,sys,re
from lxml import etree as ET
root=Path(__file__).resolve().parent
models=root/'models'
mc_dir=Path(os.environ.get('MATHCAT_HOME',models/'mc'))
sys.path.insert(0,str(mc_dir))
import libmathcat_py as mc
mc.SetRulesDir(str(mc_dir/'Rules'))
mc.SetPreference('BrailleCode','Nemeth')
def pure(f):
    g=ET.fromstring(ET.tostring(f,with_tail=False))
    ET.cleanup_namespaces(g)
    return ET.tostring(g,encoding='unicode')
def options(lang='en',tuned=False,style='ClearSpeak'):
    if lang not in mc.GetSupportedLanguages():raise ValueError(lang)
    mc.SetPreference('Language',lang)
    mc.SetPreference('SpeechStyle',style)
    mc.SetPreference('ClearSpeak_Fractions','GeneralEndFrac' if tuned else 'Auto')
def speak(f,lang='en',tuned=False,role=None,style='ClearSpeak'):
    options(lang,tuned,style)
    orig=pure(f)
    copy=ET.fromstring(orig.encode())
    edits=[]
    from roles import apply_roles
    if tuned:edits=apply_roles(copy,lang,role)
    string=pure(copy)
    mc.SetMathML(string)
    return dict(words=mc.GetSpokenText().strip(),braille=mc.GetBraille(''),edits=edits,mathml=string)
def tts_en(s):
    # TTS spelling rules are English only. Never use them on the printed page.
    s=s.replace('greater than over equal to','greater than or equal to').replace('less than over equal to','less than or equal to')
    s=s.replace('open paren','open parenthesis').replace('close paren','close parenthesis')
    s=s.replace('cap l,','capital ell,')
    s=re.sub(r'\bcap ([a-z])\b',r'capital \1',s)
    s=re.sub(r'\bmu-th power\b','power of mew',s)
    s=re.sub(r'\bnu-th power\b','power of new',s)
    for k,v in [('nu','new'),('mu','mew'),('phi','fye'),('m','em'),('w','double you'),('b','bee'),('e','ee'),('x','ex'),('z','zee'),('d','dee')]:
        s=re.sub(r'\b'+k+r'\b',v,s)
    return re.sub(r'\s+',' ',s).strip()
