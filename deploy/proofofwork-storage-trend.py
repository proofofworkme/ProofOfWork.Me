#!/usr/bin/python3 -I
"""Read existing storage observations; forecast reserve exhaustion, never prune."""
import datetime
import fnmatch
import json
import os
import re
import subprocess
import sys
import time

DAY = 86400
GIB = 1024**3
MAX_OBSERVATION_AGE_SECONDS = 15 * 60
PATTERN = re.compile(r'^storage target=(\S+) filesystem=\S+ used_percent=\d+ inode_used_percent=\d+ available_bytes=(\d+) available_inodes=\d+$')

ALLOCATION_POLICIES = {
    'ui': [
        {'path': '/var/backups/proofofwork-ui', 'reviewBytes': 16 * GIB, 'criticalBytes': 32 * GIB,
         'label': 'ui-release-and-rollback-evidence'},
        # The stager caps this folder at 8 GiB and each release leaves a source
        # checkout of about 0.35 GiB, so review two GiB ahead of that cap.
        {'path': '/var/tmp/proofofwork-deploy', 'reviewBytes': 6 * GIB, 'criticalBytes': 8 * GIB,
         'label': 'ui-deploy-scratch'},
        {'path': '/var/www', 'reviewBytes': 4 * GIB, 'criticalBytes': 16 * GIB,
         'label': 'ui-live-and-staged-surfaces'},
        {'path': '/var/log', 'reviewBytes': 2 * GIB, 'criticalBytes': 8 * GIB,
         'label': 'system-and-application-logs'},
    ],
    'node': [
        {'path': '/data/proofofwork-postgres-backups', 'reviewBytes': 128 * GIB, 'criticalBytes': 256 * GIB,
         'label': 'node-postgres-backups'},
        {'path': '/data/proofofwork-postgres-tablespaces', 'reviewBytes': 256 * GIB, 'criticalBytes': 512 * GIB,
         'label': 'node-postgres-tablespaces'},
        {'path': '/data/proofofwork-api-cache', 'reviewBytes': 32 * GIB, 'criticalBytes': 96 * GIB,
         'label': 'node-api-cache'},
        {'path': '/data/proofofwork-backups', 'reviewBytes': 64 * GIB, 'criticalBytes': 128 * GIB,
         'label': 'node-general-backups'},
        # Holds the retained runtime archives, the per-release receipts the
        # overlay acceptance list cites, and replay custody archives: about
        # 33 GiB on 2026-12-06 after its redundant restore copies were removed.
        {'path': '/data/proofofwork-release-backups', 'reviewBytes': 48 * GIB, 'criticalBytes': 64 * GIB,
         'label': 'node-release-backups'},
        {'path': '/var/log', 'reviewBytes': 2 * GIB, 'criticalBytes': 8 * GIB,
         'label': 'system-and-application-logs'},
    ],
}


def forecast(samples, now, available, reserve):
    """Use the larger observed 1-day/7-day net consumption, with integer bytes."""
    samples = sorted((int(t), int(b)) for t, b in samples if now - 8 * DAY <= t <= now and b >= 0)
    rates = []
    windows = []
    for days in (1, 7):
        # Require an observation close to the window boundary, not a misleading
        # extrapolation from a deployment-sized five-minute interval.
        candidates = [(t, b) for t, b in samples if abs((now - t) - days * DAY) <= 3600]
        if not candidates:
            continue
        t, before = min(candidates, key=lambda item: abs(now - item[0] - days * DAY))
        elapsed = now - t
        if elapsed <= 0:
            continue
        consumed = max(0, before - available)
        per_day = (consumed * DAY + elapsed - 1) // elapsed
        rates.append(per_day)
        windows.append({'days': days, 'elapsedSeconds': elapsed, 'netConsumedBytes': before - available})
    rate = max(rates, default=0)
    runway = max(0, available - reserve)
    seconds = runway * DAY // rate if rate else None
    status = 'critical' if available < reserve or (seconds is not None and seconds <= DAY) else 'warning' if seconds is not None and seconds <= 7 * DAY else 'ok' if windows else 'insufficient-history'
    return {'status': status, 'availableBytes': available, 'reserveBytes': reserve,
            'headroomBytes': runway, 'netConsumptionBytesPerDay': rate if windows else None,
            'secondsToReserve': seconds, 'windows': windows,
            'basis': 'conditional-historical-net-consumption',
            'healthCategory': 'capacity',
            'limitation': 'Conditional on the observed net rate continuing; sudden growth, cleanup and backup bursts can change this estimate.'}


def allocation_report(policy, allocated):
    review = int(policy.get('reviewBytes') or 0)
    critical = int(policy.get('criticalBytes') or 0)
    status = 'measured'
    severity = 0
    if critical and allocated >= critical:
        status = 'critical-review'
        severity = 1
    elif review and allocated >= review:
        status = 'review'
        severity = 1
    report = {'event': 'storage-allocation', 'path': policy['path'],
              'label': policy.get('label', 'unclassified'), 'allocatedBytes': allocated,
              'status': status, 'healthCategory': 'allocation-review',
              'capacityEmergency': False, 'cleanupApproved': False}
    if review:
        report['reviewBytes'] = review
    if critical:
        report['criticalBytes'] = critical
    if severity:
        report['reviewRequired'] = True
        report['reason'] = 'allocation-threshold-crossed'
        report['thresholdBand'] = 'critical' if critical and allocated >= critical else 'review'
        report['note'] = 'Review dependencies before any cleanup; this measurement alone does not approve deletion.'
    return severity, report


def observation_report(samples, now, available, reserve, warning):
    """A valid long-term forecast does not certify the five-minute producer."""
    valid = [int(t) for t, b in samples if 0 <= t <= now and b >= 0]
    latest = max(valid, default=None)
    age = now - latest if latest is not None else None
    reasons = []
    if age is None:
        reasons.append('no-valid-producer-observation')
    elif age > MAX_OBSERVATION_AGE_SECONDS:
        reasons.append('producer-observation-stale')
    if available < reserve:
        reasons.append('available-bytes-below-reserve')
    elif available < warning:
        reasons.append('available-bytes-below-warning')
    severity = 2 if available < reserve else 1 if reasons else 0
    return severity, {'event': 'storage-observation-health',
                      'status': ('ok', 'warning', 'critical')[severity],
                      'latestObservationEpoch': latest, 'observationAgeSeconds': age,
                      'maximumObservationAgeSeconds': MAX_OBSERVATION_AGE_SECONDS,
                      'availableBytes': available, 'reserveBytes': reserve,
                      'warningBytes': warning, 'reasons': reasons,
                      'limitation': 'Producer freshness and default absolute-byte thresholds; not a timer or external alert-delivery certificate.'}


def node_data_allocation_report(path, allocated):
    """Attribute top-level /data space without treating evidence as cleanup material."""
    normalized = os.path.normpath(path)
    if normalized == '/data/bitcoin':
        policy = {'path': normalized, 'label': 'canonical-bitcoin-core-chainstore'}
    elif normalized == '/data/electrs':
        policy = {'path': normalized, 'label': 'canonical-electrs-index'}
    elif normalized == '/data/mempool':
        policy = {'path': normalized, 'label': 'mempool-index'}
    elif fnmatch.fnmatch(normalized, '/data/proofofwork-incb-*'):
        policy = {'path': normalized, 'label': 'work-amo-replay-or-recovery-evidence',
                  'reviewBytes': 32 * GIB, 'criticalBytes': 64 * GIB}
    else:
        policy = {'path': normalized, 'label': 'unclassified-node-data',
                  'reviewBytes': 32 * GIB, 'criticalBytes': 64 * GIB}
    return allocation_report(policy, allocated)


def main():
    assert sys.flags.isolated and os.geteuid() == 0 and sys.argv[1:] in (['ui'], ['node'])
    role = sys.argv[1]
    unit = 'proofofwork-' + role + '-storage-health.service'
    now = int(time.time())
    # Existing five-minute observations avoid a second mutable state database.
    result = subprocess.run(['/usr/bin/journalctl', '--unit=' + unit, '--since=8 days ago',
                             '--output=json', '--no-pager', '--lines=12000'],
                            capture_output=True, timeout=30, check=True)
    assert len(result.stdout) <= 32 * 1024**2, 'Journal observation budget exceeded'
    samples = {}
    for line in result.stdout.splitlines():
        row = json.loads(line)
        message = row.get('MESSAGE')
        match = PATTERN.fullmatch(message) if isinstance(message, str) else None
        if match:
            samples.setdefault(match[1], []).append((int(row['__REALTIME_TIMESTAMP']) // 1000000, int(match[2])))
    targets = {'/': (10 * GIB, (12 if role == 'ui' else 20) * GIB)}
    if role == 'node':
        targets['/data'] = (100 * GIB, 200 * GIB)
    severity = 0
    capacity_severity = 0
    allocation_review_severity = 0
    for target, (reserve, warning) in targets.items():
        mount = subprocess.check_output(['/usr/bin/findmnt', '-n', '-o', 'TARGET', '--target', target], text=True, timeout=5).strip()
        assert mount == target, 'Expected mount missing: ' + target
        stat = os.statvfs(target)
        available = stat.f_bavail * stat.f_frsize
        observed_severity, observed = observation_report(samples.get(target, []), now,
                                                        available, reserve, warning)
        print(json.dumps({'role': role, 'target': target, **observed}), flush=True)
        severity = max(severity, observed_severity)
        capacity_severity = max(capacity_severity, observed_severity)
        item = forecast(samples.get(target, []), now, available, reserve)
        print(json.dumps({'event': 'storage-growth-forecast', 'role': role, 'target': target,
                          'at': datetime.datetime.now(datetime.timezone.utc).isoformat(), **item}), flush=True)
        forecast_severity = {'critical': 2, 'warning': 1, 'insufficient-history': 1, 'ok': 0}[item['status']]
        severity = max(severity, forecast_severity)
        capacity_severity = max(capacity_severity, forecast_severity)
    # Attribute current allocation separately. Values must not be summed: hard
    # links and recovery copies may share blocks. No path is a cleanup candidate.
    for policy in ALLOCATION_POLICIES[role]:
        path = policy['path']
        if not os.path.isdir(path):
            print(json.dumps({'event': 'storage-allocation', 'path': path,
                              'label': policy.get('label', 'unclassified'),
                              'status': 'absent', 'cleanupApproved': False}), flush=True)
            continue
        try:
            measured = subprocess.run(['/usr/bin/du', '--one-file-system', '--summarize', '--block-size=1', path], capture_output=True, timeout=30, check=True)
            allocated = int(measured.stdout.split()[0])
            allocation_severity, report = allocation_report(policy, allocated)
            print(json.dumps(report), flush=True)
            severity = max(severity, allocation_severity)
            allocation_review_severity = max(allocation_review_severity, allocation_severity)
        except (subprocess.SubprocessError, ValueError):
            print(json.dumps({'event': 'storage-allocation', 'path': path,
                              'label': policy.get('label', 'unclassified'),
                              'status': 'incomplete', 'cleanupApproved': False,
                              'reviewRequired': True}), flush=True)
            severity = max(severity, 1)
    if role == 'node':
        # One low-priority top-level attribution pass explains unexplained
        # /data growth. It reports measurements and review flags only; it never
        # removes or changes a path. Static policy paths above keep their
        # existing purpose-specific thresholds and are not emitted twice.
        try:
            measured = subprocess.run(
                ['/usr/bin/du', '--one-file-system', '--max-depth=1',
                 '--block-size=1', '/data'],
                capture_output=True, timeout=60, check=True)
            static_paths = {policy['path'] for policy in ALLOCATION_POLICIES['node']}
            for line in measured.stdout.decode('utf-8', errors='strict').splitlines():
                size_text, path = line.split('\t', 1)
                path = os.path.normpath(path)
                allocated = int(size_text)
                if path == '/data' or path in static_paths or allocated < GIB:
                    continue
                allocation_severity, report = node_data_allocation_report(path, allocated)
                print(json.dumps(report), flush=True)
                severity = max(severity, allocation_severity)
                allocation_review_severity = max(allocation_review_severity, allocation_severity)
        except (subprocess.SubprocessError, UnicodeError, ValueError):
            print(json.dumps({'event': 'storage-allocation', 'path': '/data',
                              'label': 'node-data-top-level-attribution',
                              'status': 'incomplete', 'cleanupApproved': False,
                              'reviewRequired': True}), flush=True)
            severity = max(severity, 1)
    print(json.dumps({'event': 'storage-health-summary', 'role': role,
                      'status': ('ok', 'warning', 'critical')[severity],
                      'capacitySeverity': capacity_severity,
                      'allocationReviewSeverity': allocation_review_severity,
                      'cleanupApproved': False}), flush=True)
    return severity


if __name__ == '__main__':
    sys.exit(main())
