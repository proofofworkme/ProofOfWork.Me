"""Compile a distinct rollback-only profile of the same prepared inode algorithm."""
import ast
from pathlib import Path


def render():
    code=Path(__file__).with_name('prepared_stage.py').read_text()
    required={"work-amo-production-qualification-v1":2,
              "pow-amo-production-detached-custody-evidence-v1":2,
              "pow-amo-production-stage-complete-v1":2}
    for old,count in required.items():
        if code.count(old)!=count:raise ValueError('Prepared stage profile source changed: '+old)
    code=code.replace('work-amo-production-qualification-v1','work-amo-held-rollback-evidence-v1')
    code=code.replace('pow-amo-production-detached-custody-evidence-v1','pow-amo-rehearsal-detached-custody-evidence-v1')
    code=code.replace('pow-amo-production-stage-complete-v1','pow-amo-rehearsal-stage-complete-v1')
    for var in ('qualification','q'):
        old=var+"['qualified'] is True"
        if code.count(old)!=1:raise ValueError('Prepared qualification profile changed')
        code=code.replace(old,var+"['qualified'] is False and "+var+"['rollbackOnly'] is True and "+var+"['publishAdmission'] is False")
    pairs=(("qualification['ownerAuthoritySha256']==scope['authorizationSha256']","pin(scope['authorizationSha256'])"),
           ("q['ownerAuthoritySha256']==scope['authorizationSha256']","pin(scope['authorizationSha256']) and q['attempt']==scope['attempt']"))
    for old,new in pairs:
        if code.count(old)!=1:raise ValueError('Prepared owner profile changed')
        code=code.replace(old,new)
    ast.parse(code)
    return code.encode()
