from pathlib import Path
import json,statistics
p=Path('/tmp/nodekpt-ui-fixes-20261203/performance-final');values=json.loads((p/'performance-results.json').read_text());summary={}
keys=['first-contentful-paint','largest-contentful-paint','speed-index','total-blocking-time','cumulative-layout-shift','total-byte-weight']
for surface in ['home','catalog']:
 summary[surface]={}
 for version in ['before','after']:
  rows=[v for v in values if v['name'].startswith(surface+'-'+version+'-') and not v.get('error')]
  if rows:
   s={'runs':len(rows),'score':statistics.median(v['score'] for v in rows)}
   s.update({k:statistics.median(v['audits'][k]['value'] for v in rows) for k in keys});summary[surface][version]=s
(p/'medians.json').write_text(json.dumps(summary,indent=2));print(json.dumps(summary,indent=2))
