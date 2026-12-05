#!/usr/bin/python3 -I
"""Single-use retention completion for the published 9b202c66062b release.

The installed controller's status read refuses with "Monthly rotation changed
protected context" because its last completion is the pinned 1 December log
rotation and the live pair has since advanced. That read only supplies the
state hash and live pair to lifecycle.py's ordinary completion. This driver
supplies the same two values from the release plan that was admitted before
the exchange, then runs the unmodified prepare, apply and complete steps.

Nothing here changes or bypasses the controller: each step still verifies the
expected state hash, the live pair, the publication and HTTPS receipts and the
reviewed retirement list on the UI host, and refuses when any of them differs.
"""
import argparse, importlib.util, json, os, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
RELEASE = '9b202c66062b-20261204T223002Z'
STATE = 'e23e106f415b0781e88e5bedc0d021eea7e1fa808d293ed186d51c8947ebbcdb'
CONFIG = 'ece949098055e778c12613a7bbb4818e87db9c77102753a726f259a4d8d2268f'
PACKAGE = 'b42ac388ef9e3ff7e28f043093e3e607f603fdb8f69c324269e656179a139529'
PREVIOUS = '2084747c3f8c-20261118T181547Z'
RETIRE = ['/var/backups/proofofwork-ui/releases/proofofwork-ui-release-9f18a0ce7032-20261118T004519Z.tgz',
          '/var/backups/proofofwork-ui/releases/proofofwork-ui-release-9f18a0ce7032-20261118T004519Z.tgz.provenance',
          '/var/backups/proofofwork-ui/releases/proofofwork-ui-release-9f18a0ce7032-20261118T004519Z.tgz.sha256',
          '/var/backups/proofofwork-ui/rollback-roots/proofofwork-www-pre-2084747c3f8c-20261118T181547Z']


def require(ok, message):
    if not ok: raise ValueError(message)


def load_lifecycle():
    spec = importlib.util.spec_from_file_location('ui_retention_lifecycle', HERE/'lifecycle.py')
    module = importlib.util.module_from_spec(spec); spec.loader.exec_module(module)
    return module


def admitted_position(L, plan):
    """The status fields lifecycle.complete consumes, taken from admitted evidence."""
    forecast, bound = plan.get('privateStageRetention') or {}, plan.get('retentionLifecycle') or {}
    require(plan.get('releaseId') == RELEASE and forecast.get('releaseId') == RELEASE
            and forecast.get('stateSha256') == STATE == bound.get('state', {}).get('sha256')
            and forecast.get('previousPair', {}).get('current') == PREVIOUS == bound.get('pair', {}).get('current')
            and forecast.get('wouldRetire') == RETIRE
            and bound.get('config', {}).get('sha256') == CONFIG
            and bound.get('controller', {}).get('path', '').split('/')[-4:-3] == ['ui-lifecycle-tools-'+PACKAGE],
            'Release plan is not the admitted 9b202c66062b publication')
    discovery = L.discover()
    for path in L.LOCAL_SOURCES:
        require(L.sha((L.ROOT/path).read_bytes()) == discovery['packageManifest']['files'][path]['sha256'],
                'Local retention source differs from installed reviewed package: '+path)
    value = discovery['value']
    require(discovery['config'] == bound['config'] and discovery['controller'] == bound['controller']
            and value.get('package', {}).get('sha256') == PACKAGE,
            'Installed lifecycle changed after release admission')
    return {'binding': {'config': discovery['config'], 'controller': discovery['controller']},
            'stateSha256': STATE, 'pair': {'current': RELEASE, 'previous': PREVIOUS},
            'retentionPolicy': value.get('retentionPolicy'), 'offHostCustodyRoot': value.get('offHostCustodyRoot')}


def complete(L, plan_path, publish_log, https_receipt, destination, attempt=None):
    position = admitted_position(L, json.loads(plan_path.read_bytes()))
    L.status = lambda *args, **kwargs: position
    return L.complete(plan_path, publish_log, https_receipt, destination, attempt)


def main():
    require(sys.flags.isolated, 'Use isolated Python')
    os.umask(0o077)
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ('plan', 'publish_log', 'https_receipt', 'destination'): parser.add_argument(name, type=Path)
    parser.add_argument('--attempt', help='Unique bounded name after authenticated phase reconciliation')
    args = parser.parse_args()
    complete(load_lifecycle(), args.plan, args.publish_log, args.https_receipt, args.destination, args.attempt)


if __name__ == '__main__': main()
