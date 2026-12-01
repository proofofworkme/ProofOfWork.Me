"""Hardwired production hot source compiler; private/rehearsal receipts remain distinct."""
from pathlib import Path
import runpy
_SOURCE=runpy.run_path(str(Path(__file__).resolve().with_name('held_render.py')))

def render(evidence,**reviewed):
    return _SOURCE['render_production'](evidence,**reviewed)
