#!/usr/bin/python3 -I
"""Authenticate the AMO scratch exchanges and their historical inodes."""
from pathlib import Path
from types import SimpleNamespace


APPROVAL = '512d190246031cbaa5ff8ceec32955ddfa742a4c893e0777d03f6af0967459a8'
GRANT = 'audits/2026-11-24-amo-ui-scratch-capacity-scope.json'
DIRECTORY = Path('/var/lib/proofofwork-ui-scratch-capacity') / APPROVAL
CAPACITY_PATH = Path('/usr/local/sbin/proofofwork-ui-capacity')
PRIOR_SHA = 'dfcee2f385e84c42aa98529dd4926fc27c5c6fb4bd0c50b3905b3a3248141df3'
NEXT_SHA = 'd38a524da2d9ba5c035dc62acf4880d7235f32d49e7a4c0d7c1a77f6715aae99'
PRIOR_BYTES, NEXT_BYTES = 6 * 1024**3, 7 * 1024**3
PREDECESSOR_AUTHORITY = {
    'approvalSha256': 'fc9c1970f3c7866f75851972cbfa51e7464303f9200ba54182b937e80c3a8a3f',
    'installedSha256': '6b1d53966039692e477ebfe68f734ba7267e1945024e84291fb3571f3f5791f5',
    'intentSha256': '36275b015400e00567f61a8c83fc6b043ae412774e0b54d35eabf75bbe190027',
}
AMO_EDGE = SimpleNamespace(approval=APPROVAL, migration='ui-scratch-6-to-7-gib-20261124',
    prior_sha=PRIOR_SHA, next_sha=NEXT_SHA, prior_bytes=PRIOR_BYTES, next_bytes=NEXT_BYTES,
    predecessor=PREDECESSOR_AUTHORITY)
CATCHUP_APPROVAL = '2bde67832b5a80106d226c49081e89c3637ac7b8a21959706392a237f00c379f'
CATCHUP_EDGE = SimpleNamespace(
    approval=CATCHUP_APPROVAL, migration='ui-scratch-7-to-7-5-gib-20261124',
    directory=DIRECTORY.parent / CATCHUP_APPROVAL,
    grant='audits/2026-11-24-amo-catchup-ui-scratch-capacity-scope.json',
    prior_sha=NEXT_SHA, next_sha='9c546b3053414eb52306c1e4098dbf1de6dc119a7fce63fa642dcc6bc7fa78df',
    prior_bytes=NEXT_BYTES, next_bytes=15 * 1024**3 // 2,
    predecessor={'approvalSha256': APPROVAL,
        'installedSha256': '1efa5921893c7c1f1d1d5572e96447a6c0d3f2f099eccf1ea0c59481bcdacc9d',
        'intentSha256': '4faa7cc20b3304719ab6f5c9efa9f07cf21368d050ba614d6e11645f978723ee'})

SOURCE_EDGE = SimpleNamespace(
    approval='c0c4ed4f3a00187260d5577d7257b67091566f89e0d5fa83ba10b1d6e1fd2d23',
    migration='ui-scratch-7-5-to-8-gib-20261124',
    grant='audits/2026-11-24-amo-source-ui-scratch-capacity-scope.json',
    prior_sha=CATCHUP_EDGE.next_sha, next_sha='e378195999f95e5d0c91e02047a0b86a1c8d16390386d23074cd142a59ff90fa',
    prior_bytes=CATCHUP_EDGE.next_bytes, next_bytes=8 * 1024**3,
    predecessor={'approvalSha256': CATCHUP_APPROVAL,
        'installedSha256': 'cf787a00ee75f99328c7b514082a88ed7a59bebf71c9db41e48da5b4c69b2a63',
        'intentSha256': '1ee39537543a8ac0c3c6d5e7c04bbdd8c0ee6e4d9c500bbb7a0e7acb2aff7690'})
SOURCE_EDGE.directory = DIRECTORY.parent / SOURCE_EDGE.approval


def verify_position(layout, runtime, *, allow_pending=False, capacity_descriptor=None):
    boost = runtime.scratch_successor_module()
    package = (*boost.SUCCESSOR_PACKAGE_FILES, 'deploy/ui-retention/amo_scratch_successor.py', GRANT)
    return boost.verify_edge(layout, runtime, AMO_EDGE, package, allow_pending=allow_pending,
                             capacity_descriptor=capacity_descriptor)


def verify_catchup_position(layout, runtime, *, allow_pending=False, capacity_descriptor=None):
    boost = runtime.scratch_successor_module()
    package = (*boost.SUCCESSOR_PACKAGE_FILES, 'deploy/ui-retention/amo_scratch_successor.py', GRANT, CATCHUP_EDGE.grant)
    return boost.verify_edge(layout, runtime, CATCHUP_EDGE, package, allow_pending=allow_pending,
                             capacity_descriptor=capacity_descriptor)


def verify_source_position(layout, runtime, *, allow_pending=False):
    boost = runtime.scratch_successor_module()
    package = (*boost.SUCCESSOR_PACKAGE_FILES, 'deploy/ui-retention/amo_scratch_successor.py', GRANT,
               CATCHUP_EDGE.grant, 'deploy/ui-retention/amo_341_recovery.py',
               'deploy/ui-retention/recovery_exchange.py', 'deploy/ui-retention/reconcile_completed_341.py',
               SOURCE_EDGE.grant)
    return boost.verify_edge(layout, runtime, SOURCE_EDGE, package, allow_pending=allow_pending)


def verify_predecessor(layout, runtime, capacity_descriptor):
    """Follow both saved predecessor inodes through to the protected physical floor."""
    boost = runtime.scratch_successor_module().verify_position(
        layout, runtime, capacity_descriptor=capacity_descriptor)
    runtime.require(boost and boost['position'] == 'after' and boost['authority']
                    and boost['authority']['scratchBudgetBytes'] == PRIOR_BYTES
                    and all(boost['authority'].get(k) == v for k, v in PREDECESSOR_AUTHORITY.items()),
                    'AMO scratch predecessor differs from the verified Boost installation')
    first = runtime._scratch_capacity_position_original(layout, capacity_descriptor=boost['predecessorDescriptor'])
    runtime.require(first and first['position'] == 'after', 'Boost scratch predecessor is unsealed')
    floor = runtime._capacity_floor_authority_original(layout, first['priorCapacity'])
    runtime.require(floor and floor['rootReserveBytes'] == 8 * 1024**3
                    and floor['growthReserveBytes'] == 64 * 1024**2, 'Original capacity floor is unverified')
    return {'boost': boost['authority'], 'original': first, 'floor': floor}


def verify_catchup_predecessor(layout, runtime, capacity_descriptor):
    seven = verify_position(layout, runtime, capacity_descriptor=capacity_descriptor)
    runtime.require(seven and seven['position'] == 'after' and seven['authority']
                    and seven['authority']['scratchBudgetBytes'] == CATCHUP_EDGE.prior_bytes
                    and all(seven['authority'].get(k) == v for k, v in CATCHUP_EDGE.predecessor.items()),
                    'Catch-up scratch predecessor differs from the verified AMO installation')
    historical = verify_predecessor(layout, runtime, seven['predecessorDescriptor'])
    return dict(historical, amo=seven['authority'])


def verify_source_predecessor(layout, runtime, capacity_descriptor):
    catchup = verify_catchup_position(layout, runtime, capacity_descriptor=capacity_descriptor)
    runtime.require(catchup and catchup['position'] == 'after' and catchup['authority']
                    and catchup['authority']['scratchBudgetBytes'] == SOURCE_EDGE.prior_bytes
                    and all(catchup['authority'].get(k) == v for k, v in SOURCE_EDGE.predecessor.items()),
                    'Source scratch predecessor differs from the verified catch-up installation')
    historical = verify_catchup_predecessor(layout, runtime, catchup['predecessorDescriptor'])
    return dict(historical, catchup=catchup['authority'])
