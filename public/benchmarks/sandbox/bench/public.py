"""Reproduce Tangle's December production timing table from the pinned facts extract."""
import argparse
import csv
import hashlib
import io
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DATA = 'a20c6da07f7c03217bed85dfbf9669ff052f74b91284dbdfdd87d2d744834df4'
SUMMARY = 'cf4a8d5c3566b373c6c6f8da357a636855fb2ce4a2f4e7b73e167cadc5f201c1'
FIELDS = [('sandbox_create','provision_ms','New sandbox'),
          ('create_first_command','create_to_first_command_ms','First command'),
          ('lifecycle_waterfall','resume_ms','Resume')]

def read(name, digest):
    source = (ROOT/name).read_bytes()
    if hashlib.sha256(source).hexdigest() != digest:
        raise ValueError('Expected the original ' + name)
    return source.decode()

def nearest_median(times):
    return sorted(times)[(len(times)-1)//2]

def replay(deadline):
    summary = json.loads(read('collector.json', SUMMARY))
    raw = list(csv.DictReader(io.StringIO(read('observations.csv', DATA))))
    clean = {}
    for row in raw:
        if row['settlement']!='CLEAN' or row['skipped']!='False':
            continue
        if row['error_code']=='CLIENT_HELD' and row['error_phase'].lower()=='client':
            continue
        clean.setdefault(row['fingerprint'],row)
    results = {'window':summary['window'], 'extract_rows':len(raw), 'unique_clean':len(clean)}
    for journey, field, label in FIELDS:
        group = [r for r in clean.values() if r['journey']==journey and float(r[field] or 0)>0]
        times = sorted(int(float(r[field])+.5) for r in group)
        stats = dict(n=len(times),p50=nearest_median(times),max=max(times),
                     cells={c:sum(r['cell']==c for r in group) for c in ('eu1','us1')})
        published = next(h for h in summary['headline'] if h['label']==label)
        if any(published[key]!=value for key,value in stats.items()):
            raise ValueError('Collector mismatch on '+label)
        stats['failed_scenario'] = sum(r['pass']!='True' for r in group)
        if journey=='create_first_command':
            measured = {r['measurement'] for r in raw if r['journey']==journey}
            excluded = measured - {r['measurement'] for r in group}
            if any(r['settlement']!='UNVERIFIED' for r in raw if r['measurement'] in excluded):
                raise ValueError('Unexpected exclusion')
            stats.update(measurements=len(measured),unverified_only=len(excluded),
                         create_p50=nearest_median([int(float(r['create_ms'])+.5) for r in group]),
                         times_ms=times,deadline_ms=deadline,within=sum(t<=deadline for t in times))
        results[journey] = stats
    return results

if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--deadline-ms',type=int,default=1000)
    args = parser.parse_args()
    if args.deadline_ms<0:
        parser.error('Deadline cannot be negative')
    print(json.dumps(replay(args.deadline_ms),indent=2))
