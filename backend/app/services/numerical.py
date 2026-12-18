import re

_UNITS = {
    "km": 1000.0, "m": 1.0, "cm": 0.01, "mm": 0.001,
    "kg": 1000.0, "g": 1.0, "mg": 0.001,
    "h": 3600.0, "hr": 3600.0, "min": 60.0, "s": 1.0,
}


def parse_number(value: str) -> float:
    text = value.strip().lower().replace(",", "")
    text = text.replace("×10^", "e").replace("x10^", "e")
    if "/" in text and text.count("/") == 1:
        left, right = text.split("/")
        return float(left) / float(right)
    match = re.match(r"^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?", text)
    if not match:
        raise ValueError("Not a number")
    return float(match.group(0))


def grade_numerical(given: str, expected: str, tolerance: float = 0.01, given_unit: str = "", expected_unit: str = "") -> bool:
    try:
        got = parse_number(given)
        want = parse_number(expected)
    except (ValueError, ZeroDivisionError):
        return False
    if given_unit and expected_unit and given_unit.lower() in _UNITS and expected_unit.lower() in _UNITS:
        got *= _UNITS[given_unit.lower()]
        want *= _UNITS[expected_unit.lower()]
    scale = max(1.0, abs(want))
    return abs(got - want) <= max(tolerance, tolerance * scale)
