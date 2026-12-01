"""Fresh real data/WAL capacity floors, preserving the original physical policy."""
import os
from pathlib import Path
G=1024**3
M=1024**2
DATA=Path('/data')
WAL=Path('/var/lib/postgresql/16/main/pg_wal')

def need(ok,why):
    if not ok:raise ValueError(why)
def observe():
    need(os.getuid()==os.getgid()==0 and os.uname().nodename.split('.')[0]=='pow-bitcoin-01','Exact root capacity observer required')
    d,w=os.statvfs(DATA),os.statvfs(WAL)
    need(os.stat(DATA).st_dev==64514 and os.stat(WAL).st_dev==64512,'Wrong original data/WAL device')
    return {'dataAboveFloor':d.f_bavail*d.f_frsize-(d.f_blocks*d.f_frsize+9)//10,
            'walFree':w.f_bavail*w.f_frsize,'dataInodes':d.f_favail,'walInodes':w.f_favail}
def validate(reservation,physical,*,writer_observed=False):
    need(type(writer_observed) is bool and type(reservation) is dict and
         set(reservation)=={'additionalDataBytes','additionalWalBytes','requiredDataInodes','requiredWalInodes'} and
         all(type(v) is int and 0<v<=64*G for v in reservation.values()) and reservation['additionalDataBytes']>=4*G and
         min(reservation['requiredDataInodes'],reservation['requiredWalInodes'])>=128,
         'Exact complete measured reservation required')
    required={'dataAboveFloor':4*G,'walFree':22*G+512*M,'dataInodes':1024,'walInodes':256} if writer_observed else {
         'dataAboveFloor':reservation['additionalDataBytes'],'walFree':22*G+reservation['additionalWalBytes'],
         'dataInodes':reservation['requiredDataInodes'],'walInodes':reservation['requiredWalInodes']}
    need(type(physical) is dict and set(physical)==set(required) and all(type(physical[k]) is int and physical[k]>=v for k,v in required.items()),
         'Actual remaining physical capacity crossed its complete admission or recovery floor')
    return True
