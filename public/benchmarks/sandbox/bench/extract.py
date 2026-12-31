"""Project public Tangle observations to CSV for inspection. Never schedules work or produces website scores."""
import codecs
import csv
import hashlib
import json
import mmap
import sys

# Each daily run is an independent JSON object. The document is >512 MiB.
def runs(path):
    with open(path, 'rb') as handle, mmap.mmap(handle.fileno(), 0, access=mmap.ACCESS_READ) as src:
        marker = b'"runs":['
        start = src.find(b'"daily_matrix":{')
        if start < 0 or src.find(marker, start) < 0:
            raise ValueError('Expected daily_matrix.runs')
        i = src.find(marker, start) + len(marker)
        decoder = json.JSONDecoder()
        reader = codecs.getincrementaldecoder('utf-8')()
        data = ''
        while True:
            if data.startswith(']'):
                return
            if data.startswith(','):
                data = data[1:]
            try:
                run, end = decoder.raw_decode(data)
            except json.JSONDecodeError:
                chunk = src[i:i+262144]
                if not chunk:
                    raise
                i += len(chunk)
                data += reader.decode(chunk)
                continue
            yield run
            data = data[end:]

fields = 'scenario_id timestamp cell host_group journey sandbox_profile pass skipped error_code error_phase provision_ms create_ms first_exec_ms create_to_first_command_ms first_exec_rtt_ms resume_ms'.split()
writer = csv.DictWriter(sys.stdout, ['fingerprint','measurement','settlement'] + fields, lineterminator='\n')
writer.writeheader()
for run in runs(sys.argv[1]):
    for r in run['records']:
        if r.get('target') != 'production' or r.get('host_agent_runtime_backend') != 'firecracker':
            continue
        if r.get('journey') not in ('sandbox_create','create_first_command','lifecycle_waterfall'):
            continue
        if r['journey'] == 'lifecycle_waterfall' and r.get('sandbox_profile') != 'plain':
            continue
        if not sys.argv[2] <= r['timestamp'] <= sys.argv[3]:
            continue
        tags = r.get('tags') or []
        settlement = next((v[7:] for v in tags if v.startswith('sample:')), 'UNKNOWN')
        fingerprint = hashlib.sha256(json.dumps(r, sort_keys=True).encode()).hexdigest()
        start = next((v[13:] for v in tags if v.startswith('sample.start:')),r['timestamp'])
        values = [r.get('run_id'),r.get('scenario_id'),r.get('iteration'),start]
        measurement = hashlib.sha256(json.dumps(values).encode()).hexdigest()[:20]
        writer.writerow(dict(fingerprint=fingerprint, measurement=measurement, settlement=settlement, **{k:r.get(k) for k in fields}))
