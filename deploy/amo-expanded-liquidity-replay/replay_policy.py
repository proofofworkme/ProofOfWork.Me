"""Strict source-time reader of the shared AMO limits; never grants runtime authority."""
import json
from pathlib import Path

FIELDS = ("model", "anchorHeight", "maxReplayBlocks", "maxContinuationBlocks", "maxNativeBytes", "maxRawBytes", "maxAllocatedStageBytes", "maxNativeFrameBytes", "maxQualificationBytes", "maxQualificationLogicalBytes", "maxQualificationPieceBytes")

def _pairs(items):
    value = dict(items)
    if len(value) != len(items):
        raise ValueError("Duplicate AMO resource policy field")
    return value

def read_policy(raw):
    if type(raw) is not bytes or not 0 < len(raw) <= 4096:
        raise ValueError("Invalid AMO resource policy bytes")
    value = json.loads(raw, object_pairs_hook=_pairs)
    if type(value) is not dict or tuple(value) != FIELDS or value["model"] != "work-amo-replay-resource-policy-v1":
        raise ValueError("Unexpected AMO resource policy schema")
    if any(type(value[k]) is not int or not 0 < value[k] <= 9007199254740991 for k in FIELDS[1:]):
        raise ValueError("Invalid AMO resource policy integer")
    if raw != (json.dumps(value, indent=2, ensure_ascii=False) + "\n").encode():
        raise ValueError("Noncanonical AMO resource policy bytes")
    if not (value["anchorHeight"] == 977229 and value["maxReplayBlocks"] % value["maxContinuationBlocks"] == 0 and
            value["maxContinuationBlocks"] <= 16 and value["anchorHeight"] + value["maxReplayBlocks"] <= 9007199254740991 and
            value["maxNativeBytes"] > value["maxAllocatedStageBytes"] and value["maxAllocatedStageBytes"] == 48 * 1024**3 and
            value["maxRawBytes"] == 4 * 1024**3 and value["maxNativeFrameBytes"] == 128 * 1024**2 and
            value["maxQualificationBytes"] == 128 * 1024**2 and value["maxQualificationLogicalBytes"] == 192 * 1024**2 and
            value["maxQualificationPieceBytes"] == 16 * 1024**2 and value["maxNativeBytes"] % 1024**3 == 0 and
            value["maxNativeBytes"] + value["maxNativeFrameBytes"] <= 9007199254740991):
        raise ValueError("AMO resource policy exceeds the reviewed finite envelope")
    return value

POLICY = read_policy(Path(__file__).with_name("limits.json").read_bytes())
MAX_BLOCKS = POLICY["maxReplayBlocks"]
LAST_HEIGHT = POLICY["anchorHeight"] + MAX_BLOCKS
MAX_CONTINUATION = POLICY["maxContinuationBlocks"]
HISTORICAL_STAGE_FRAMES = 742
FRESH_GROUPS = (MAX_BLOCKS - HISTORICAL_STAGE_FRAMES + MAX_CONTINUATION - 1) // MAX_CONTINUATION
FOUR_DIGIT_OFFSETS = tuple(x for x in range(HISTORICAL_STAGE_FRAMES, MAX_BLOCKS, MAX_CONTINUATION) if x >= 1000)
