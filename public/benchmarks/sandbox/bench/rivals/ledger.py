"""Summarize customer-scored tasks in one cell and one benchmark week."""
import json
import sys
from collections import defaultdict
from decimal import Decimal

def summarize(rows):
    groups = defaultdict(dict)
    keys = set()
    for row in rows:
        if row['op'] != 'task' or row.get('scored') is not True:
            raise ValueError('Use only the scored task ledger')
        keys.add((row['week'],row['cell'],row['task']))
        arm = groups[row['provider']]
        i = row['round']
        if type(i) != int or i not in range(120) or i in arm:
            raise ValueError('Duplicate or invalid round')
        if type(row['verified']) != bool:
            raise ValueError('Explicit verification required')
        arm[i] = row
    if len(keys) != 1:
        raise ValueError('Provide exactly one week, cell and task')
    paired = set.intersection(*(set(a) for a in groups.values()))
    common = {i for i in paired if all(a[i]['verified'] for a in groups.values())}
    output = {'paired_starts':len(paired), 'paired_verified':len(common), 'providers':{}}
    for p, arm in groups.items():
        verified = sum(r['verified'] for r in arm.values())
        result = dict(starts=len(arm),missing=120-len(arm),verified=verified,failed=len(arm)-verified)
        for column in ('gross_usd','net_usd'):
            amounts = [r.get(column) for r in arm.values()]
            charges = [Decimal(str(v)) for v in amounts if v is not None]
            if any(not v.is_finite() or v<0 for v in charges):
                raise ValueError('Invalid amount')
            complete = len(amounts)==len(charges)
            total = sum(charges,Decimal(0))
            result[column] = dict(known_subtotal=str(total), unpriced=len(amounts)-len(charges),
                                  per_pass=str(total/verified) if complete and verified else None)
        output['providers'][p] = result
    return output

if __name__ == '__main__':
    print(json.dumps(summarize(json.loads(line) for line in sys.stdin),indent=2))
