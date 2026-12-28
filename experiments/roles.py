"""Superscript roles for the MathCAT feasibility trial.
Match a source passage and a shape together. Mark up a working copy only.
No global change to MathCAT, no language fallback."""
import re
from lxml import etree as ET
def chars(x):return ''.join(x.itertext()).strip()
# The labels in Cantor 1892 number the three examples. In 1878 he explicitly
# calls f and x auxiliary variables and stipulates ranges for the different f.
# In Dedekind 1852 see the integrand in (9) and the text immediately after (11).
ROLE={
 'cantor.J01.examples': [('E','I','label'),('E','II','label'),('E','III','label')],
 'cantor.C84.391':[('f','(ν)','index')],
 'cantor.C84.386':[('f','′','prime'),('f','″','prime'),('f','(ν)','index')],
 'cantor.C84.387':[('x','″','prime'),('x','IV','index'),('x','(2ν)','index')],
 'dedekind.E52.100':[('x','μ','power'),('x','ν','power'),('x','b−1','power')],
 'dedekind.E52.155':[('b','′','prime')],
 'dedekind.E52.162':[('φ','″','derivative')],
 'cantor.D67.2':[('X','2','power')],
}
LABELS={'en':('with_label','with_index','superscript'),'de':('mit_Kennzahl','mit_Index','hochgestellt'),'fr':('avec_étiquette','avec_indice','en_exposant'),'es':('con_etiqueta','con_índice','superíndice')}
def apply_roles(tree,lang,source=None):
    if source and source not in ROLE:raise ValueError('Unknown annotation '+source)
    sup=tree.findall('.//{*}msup')
    if not sup and source:raise ValueError('Missing superscript in '+source)
    if any(len(n)!=2 for n in sup):raise ValueError('Malformed superscript')
    keys=[(chars(n[0]),chars(n[1]))for n in sup]
    if source and keys!=[r[:2]for r in ROLE[source]]:raise ValueError('Stale roles in '+source)
    if len(sup) and lang not in LABELS:raise ValueError('No localized index prompt')
    edits=[]
    for i,n in enumerate(sup):
        a,b=keys[i]
        role=ROLE[source][i][2] if source else ('prime' if b in ('′','″','‴','⁗') else 'unresolved')
        if any('intent' in c.attrib or 'arg' in c.attrib for c in n.iter()):
            raise ValueError('Inspect existing author intent and nested annotations before merging')
        edits.append([a,b,role])
        if role in ('power','prime','derivative'):continue # keep MathCAT's conventional prime reading
        if role not in ('label','index','unresolved'):raise ValueError(role)
        phrase=LABELS[lang][{'label':0,'index':1,'unresolved':2}[role]]
        n.set('intent','_'+phrase+':infix($base,$tag)')
        n[0].set('arg','base');n[1].set('arg','tag')
        if role in ('label','index') and b in ('I','II','III','IV'):
            n[1].set('intent',str(('I','II','III','IV').index(b)+1))
    # msubsup has its own semantics. The only combined script admitted
    # here is the explicitly verified pair of integral limits.
    for n in tree.findall('.//{*}msubsup'):
        if tuple(map(chars,n))!=('∫','0','∞'):
            raise ValueError('Unclassified combined scripts')
        edits.append(['∫','0,∞','bounds'])
    for n in tree.iter():
        if ET.QName(n).localname in ('mmultiscripts','mover','munderover'):raise ValueError('Check non-simple scripts separately')
    return edits
