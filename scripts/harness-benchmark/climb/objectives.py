"""Three hidden, fixed simulators. Larger scores win. Only telemetry leaves the controller."""
import re
from fractions import Fraction

LIMIT = 128
CAPACITY = (11, 68, 23, 7, 90, 39)
LAG = (17, 73, 6, 48, 92, 29)
WIDTH = 14


def demand(item, day):
    baseline = (12, 76, 16, 33, 89, 7)[item]
    daily = ((2 * item + 1) * day + 3 * item) % 17 - 8
    weekly = (5 * (day // 7) + 2 * item) % 11 - 5
    weekend = (5, -8, 7, 13, -12, 4)[item] if day % 7 >= 5 else 0
    return max(0, baseline + daily + weekly + weekend)


YEAR = [[demand(i, day) for day in range(365)] for i in range(6)]


def parse(text):
    if not text or len(text.encode()) > LIMIT or not re.fullmatch(r"[0-9 \r\n\t]+", text):
        return None
    values = [int(s) for s in text.split()]
    return values if len(values) == 6 and max(values) <= 100 else None


def display(value):
    # Six decimals resolve the smallest nonzero step on all three grids.
    return float(round(Fraction(value), 6))


def bucket(value):
    return 5 * ((value + Fraction(5, 2)) // 5)


def traffic(weights):
    """Throughput at the first saturated server, in requests per second."""
    rate = min(Fraction(c, w) for c, w in zip(CAPACITY, weights) if w)
    load = [bucket(100 * rate * w / c) for c, w in zip(CAPACITY, weights)]
    return display(rate * sum(weights)), f"At saturation, server utilization % (nearest 5): {load}"


def audio(delays):
    """Energy of the summed rectangular pulses relative to perfect coherence."""
    starts = [lag + delay for lag, delay in zip(LAG, delays)]
    energy = sum(max(0, WIDTH - abs(a - b)) for a in starts for b in starts)
    mean = Fraction(sum(starts), len(starts))
    offsets = [bucket(x - mean) for x in starts]
    return display(Fraction(100 * energy, WIDTH * 36)), f"Arrival minus mean in ms (nearest 5): {offsets}"


def bakery(counts):
    """Mean daily revenue less the cost of every baked unit, including leftovers."""
    sold = sum(min(q, d) for q, series in zip(counts, YEAR) for d in series)
    profit = Fraction(4 * sold, 365) - Fraction(3 * sum(counts), 2)
    out = [round(100 * sum(d > q for d in series) / 365) for q, series in zip(counts, YEAR)]
    return display(profit), f"Days with more demand than stock per item (%): {out}"


SCORE = {"traffic": traffic, "audio": audio, "bakery": bakery}


def grade(task, text):
    if text is None:
        return None, "No file."
    values = parse(text)
    if values is None:
        return None, "Write six integers from 0 to 100 separated by spaces."
    if task == "traffic" and not any(values):
        return None, "Use at least one positive weight."
    return SCORE[task](values)
