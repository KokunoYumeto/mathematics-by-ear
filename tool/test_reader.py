"""Offline tests. Run using Python with the MathCAT Python library and lxml."""
import json, tempfile, unittest
from pathlib import Path
import read_math as r
def m(inner):
    return r.parse(('<math xmlns="http://www.w3.org/1998/Math/MathML">'+inner+'</math>').encode())
def one(role=None):
    f=m('<msup><mi>f</mi><mrow><mo>(</mo><mi>ν</mi><mo>)</mo></mrow></msup>')
    return r.formula(f, {"roles":[role]} if role else None)
class Checks(unittest.TestCase):
    def test_definitions(self):
        for role,expected in [(None,"f superscript parenthesized nu"),("index","f with index nu"),("power","f to the power of nu"),("derivative","f derivative of order nu")]:
            record=one(role)
            self.assertEqual(record["listen"],expected)
            self.assertEqual(record["detail"],"f superscript parenthesized nu")
            self.assertEqual(bool(record["flags"]),role is None)
    def test_preserve(self):
        x=m("<mo>(</mo><mi>x</mi><mo>)</mo>");b=r.serialize(x)
        self.assertIn("parenthesis",r.formula(x)["listen"])
        self.assertEqual("x",r.formula(x,{"redundant_group":True})["listen"])
        self.assertEqual(r.serialize(x),b)
        x=m("<mo>(</mo><mi>x</mi><mo>+</mo><mi>y</mi><mo>)</mo>")
        self.assertIn("close parenthesis",r.formula(x)["listen"])
        with self.assertRaises(ValueError):r.formula(x,{"redundant_group":True})
        self.assertEqual(r.formula(m('<mi>f</mi><mo>(</mo><mi>x</mi><mo>)</mo>'))["listen"],"f of x")
    def test_double(self):
        for mark,word in [("<mn>2</mn>","2"),("<mo>′</mo>","prime")]:
            x=m("<msubsup><mi>h</mi><mi>r</mi>"+mark+"</msubsup>")
            orig=r.serialize(x)
            self.assertEqual(r.formula(x)["listen"],"h sub r, superscript "+word)
            self.assertEqual(orig,r.serialize(x))
        self.assertIn("squared",r.formula(m("<msup><mi>x</mi><mn>2</mn></msup>"),{"roles":["power"]})["listen"])
    def test_scope(self):
        x=m("<mfrac><mi>p</mi><mn>2</mn></mfrac><mo>+</mo><msup><mi>b</mi><mo>′</mo></msup>")
        s=r.formula(x)["listen"]
        self.assertLess(s.index("end fraction"),s.index("plus b prime"))
        with self.assertRaises(ValueError):r.formula(x,{"roles":["power"]})
    def test_unsupported(self):
        for blob in ["<mover><mi>x</mi><mo>¯</mo></mover>",'<msup intent=":silent"><mi>x</mi><mi>y</mi></msup>',"<msup><mi>x</mi></msup>","<msup><mi>g</mi><msup><mi>x</mi><mn>2</mn></msup></msup>"]:
            with self.assertRaises(ValueError):r.formula(m(blob))
    def test_anchors_and_context(self):
        with tempfile.TemporaryDirectory() as d:
            f=Path(d)/'source.xhtml'
            s='<html xmlns="http://www.w3.org/1999/xhtml" lang="en"><body><p id="a">A member <math xmlns="http://www.w3.org/1998/Math/MathML"><msup><mi>f</mi><mrow><mo>(</mo><mi>ν</mi><mo>)</mo></mrow></msup></math> in a family.</p><p id="b">A figure<img src="x"/></p></body></html>'
            f.write_text(s,encoding="utf-8")
            out=r.convert(f);p,q=out['paragraphs']
            self.assertIsNone(q['listen'])
            self.assertIn("superscript",p["listen"])
            key=p['pieces'][1]['key'];rules={key:dict(roles=["index"],evidence="Given as a family member.")}
            self.assertIn("with index",r.convert(f,ids=["a"],decisions=rules)["paragraphs"][0]["listen"])
            f.write_text(s.replace("member","derivative"),encoding="utf-8")
            with self.assertRaises(ValueError):r.convert(f,ids=["a"],decisions=rules)
    def test_refs(self):
        for job in json.loads((r.HERE/"selections.json").read_text(encoding="utf-8")):
            for p in job["paragraphs"]:
                self.assertFalse(p["flags"])
                for s in p["pieces"]:
                    if "mathml" in s:
                        decisions=json.loads((r.HERE/(Path(job["member"]).stem+".roles.json")).read_text(encoding="utf-8")) if s.get("evidence") else {}
                        result=r.formula(r.parse(s["mathml"].encode()),decisions.get(s["key"]))
                        for k in ("listen","detail","roles","flags"):self.assertEqual(result[k],s[k])
if __name__=="__main__":unittest.main()
