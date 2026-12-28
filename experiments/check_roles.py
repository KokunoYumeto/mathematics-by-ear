"""Exercise the local MathCAT adapter with the stored test fixtures."""
from scope import ET, mc, root, speak
import json
def check():
    if not __debug__: raise RuntimeError("Run without -O to keep assertions")
    expected = json.loads((root / "audit.json").read_text(encoding="utf-8"))
    assert mc.GetVersion() == expected["version"]
    for row in expected["roles"]:
        original = ET.fromstring(row["formula"].encode("utf-8"))
        before = ET.tostring(original)
        default = speak(original)
        guided = speak(original, tuned=True, role=row["source"])
        neutral = speak(original, tuned=True)
        assert before == ET.tostring(original)
        assert default["words"] == row["comparison"]
        assert guided["words"] == row["output"] and guided["edits"] == row["decisions"]
        assert neutral["words"] == row["no_context"]
        assert default["braille"] == guided["braille"] == neutral["braille"]
    def reject(s,reason,key=None):
        try: speak(ET.fromstring(('<math xmlns="http://www.w3.org/1998/Math/MathML">'+s+'</math>').encode()),tuned=True,role=key)
        except ValueError as exc:
            assert reason in str(exc), exc
        else: raise AssertionError("Expected stop for "+s)
    reject('<msup><mi>f</mi><mi>k</mi></msup>',"Stale","cantor.C84.391")
    reject('<msubsup><mi>v</mi><mi>i</mi><mi>j</mi></msubsup>',"combined scripts")
    reject('<msup intent=":silent"><mi>f</mi><mi>k</mi></msup>',"author intent")
    reject('<msup><mi>f</mi></msup>',"Malformed")
    reject('<mmultiscripts><mi>X</mi><mi>a</mi><mi>b</mi></mmultiscripts>',"non-simple")
    for row in expected["rows"]:
        lang, ref, pos = row["key"]
        original = ET.fromstring(row["mml"].encode())
        key = "cantor.J01.examples" if ref.endswith("-p8") and original.find('.//{*}mtable') is not None else None
        a, b = speak(original, lang), speak(original, lang, True, key)
        assert a["words"] == row["default"] and b["words"] == row["adapted"], row["key"]
        assert a["braille"] == b["braille"] == row["nemeth"] and a["braille"], row["key"]
    frac = next(q["formula"] for q in expected["roles"] if q["source"]=="dedekind.E52.155")
    for lang, steps in expected["navigation"]:
        speak(ET.fromstring(frac.encode()),lang,True,"dedekind.E52.155")
        for command, speech, text in steps:
            response = mc.DoNavigateCommand(command).strip()
            el = ET.fromstring(mc.GetNavigationMathML()[0].encode())
            assert response == speech and "".join("".join(el.itertext()).split()) == text
    print("OK",len(expected["roles"]),"reference formulas, 5 refusal cases, unchanged source and Braille,",
          len(expected["rows"]),"passage formulas and",len(expected["navigation"]),"navigation runs")
if __name__=="__main__":check()
