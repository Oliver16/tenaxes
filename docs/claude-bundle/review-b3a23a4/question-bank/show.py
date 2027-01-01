import sys;from importlib.machinery import SourceFileLoader as L
d=L('md','/home/claude/qb/pass2/make-diff.py').load_module();import json
def sh(s):
    a,b=d.a[s],d.b[s];print('##',s,d.cl.get(s),'carried' if s in d.WO else 'revised' if s in d.diff else '-', a['ids'] if a.get('ids') else '');
    if a['stem']!=b['stem']: print('  OLD',a['stem'])
    print('  NOW',(b.get('lead') or ''),'|',b['stem'],'|H:',b.get('help'));print('   ',b['options'])
if __name__=='__main__': [sh(s) for s in sys.argv[1:]]
