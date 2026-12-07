"""Report completed filesystem operation timing without paths or payloads."""

import argparse
import json
from collections import defaultdict
from pathlib import Path


def summarize(files):
    operations = defaultdict(list)
    for file in files:
        pending = {}
        for event in json.loads(file.read_text())["traceEvents"]:
            if "node.fs" not in event["cat"]:
                continue
            key = (event["tid"], event.get("id", event["name"]))
            if event["ph"] in ("b", "B"):
                pending[key] = event
            elif event["ph"] in ("e", "E") and key in pending:
                start = pending.pop(key)
                operations[start["name"]].append((event["ts"] - start["ts"]) / 1000)
    return {
        name: {
            "count": len(times),
            "totalMs": round(sum(times), 1),
            "maxMs": round(max(times), 1),
        }
        for name, times in sorted(operations.items())
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("traces", type=Path, nargs="+")
    print(json.dumps(summarize(parser.parse_args().traces), indent=2))
