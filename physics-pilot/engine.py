"""One deterministic physics request over stdin/stdout."""

import hashlib
import json
import sys

from pydantic import ValidationError

from physics import Incline, MODEL_VERSION, solve_incline, verify_incline


def main() -> int:
    raw = sys.stdin.buffer.read(4097)
    if len(raw) > 4096:
        return 2
    try:
        model = Incline.model_validate_json(raw)
    except ValidationError:
        return 2
    result = solve_incline(model)
    verification = verify_incline(model, result)
    if not verification.passed:
        return 3

    parameters = model.model_dump(mode="json")
    identity = json.dumps([MODEL_VERSION, parameters], sort_keys=True, separators=(",", ":"))
    evidence = {
        "model_version": MODEL_VERSION,
        "evidence_id": hashlib.sha256(identity.encode("utf-8")).hexdigest(),
        "model": parameters,
        "result": result.model_dump(mode="json"),
        "verification": verification.model_dump(mode="json"),
    }
    print(json.dumps(evidence, allow_nan=False, separators=(",", ":")))
    return 0


if __name__ == "__main__":
    sys.exit(main())
