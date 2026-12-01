"""This body follows the independently authenticated runtime bootstrap in rendering."""
def main(argv):
    need(type(argv) is list and len(argv)==4 and HEX.fullmatch(argv[0]) and HEX.fullmatch(argv[1]) and HEX.fullmatch(argv[3]),
         'Exact held cold inventory, plan and capsule arguments required')
    pin,key,path,cap_pin=argv
    bootstrap(pin)
    import held_plan,held_context,held_custody,held_launcher,held_worker,held_source_adapter
    requests=NATIVE/'private-current-held-cold-requests-v1'
    secure_dirs(requests)
    raw=protected(requests/(key+'.json'),16384)
    need(digest(raw)==key,'Held cold protected request differs')
    plan=held_plan.validate(held_custody.decode(raw),pin)
    need(raw==held_custody.encode(plan),'Held cold request is not canonical')
    guard=held_context.begin_worker(plan,key,path,cap_pin)
    held_context.verify_service(plan,key,pin)
    need(held_custody.create_plan(plan)==key,'Held cold custody plan differs')
    held_custody.reserve_attempt(key)
    ticket=native=None
    def before():
        nonlocal ticket,native
        guard()
        native=held_source_adapter.Source(plan,held_context.work_deadline(),guard)
        need(native.canonical() is True,'Held cold source changed before provision')
        ticket=held_custody.enter_worker(key,pin)
    def measure(lab,end,physical_guard):
        held_worker.execute(plan,lab,native,ticket,physical_guard,end,held_custody.emit_event)
    def stopped(lab,peak):
        guard()
        receipt=ticket.stopped(lab,peak)
        held_custody.emit_event({**peak,'stopReceiptSha256':receipt})
    held_launcher.supervise(plan,key,pin,before_provision=before,worker=measure,on_stopped=stopped)
if __name__=='__main__':main(sys.argv[1:])
