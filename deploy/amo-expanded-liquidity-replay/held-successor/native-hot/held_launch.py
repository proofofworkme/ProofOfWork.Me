"""Called only by the authenticated held owner; submit one fixed native hot job."""
import time
import disk_plan
import disk_custody
import disk_launcher
import held_context


def launch(plan,inventory_sha256,scope,preparation,verify_owner):
    disk_plan.validate(plan,inventory_sha256)
    disk_plan.need(verify_owner() is True,'Held owner withdrew before hot dispatch')
    key=disk_custody.sha(disk_custody.encode(plan))
    issued=held_context.begin_owner(plan,key,scope,preparation,verify_owner)
    disk_plan.need(disk_custody.create_plan(plan)==key,'Held hot stored plan changed')
    result=disk_launcher.submit(plan,key,inventory_sha256,reserve_attempt=disk_custody.reserve_attempt)
    disk_plan.need(held_context.guard() is True,'Held hot owner withdrew during launch')
    return {**result,'heldCalibrationCapsuleSha256':issued['sha256'],'measuredWhileHeld':True,'publicationAuthority':False}
