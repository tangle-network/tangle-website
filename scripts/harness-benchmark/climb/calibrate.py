"""Reference solutions and counterexamples use the same submission interface as the agents."""
import json
from statistics import median

from experiment import DESIGN, TASKS
from objectives import CAPACITY, LAG, YEAR, grade


def optimum():
    # Stock decisions separate. Enumerate all 101 levels for each product.
    stock = [max(range(101), key=lambda q: 8 * sum(min(x, q) for x in series) - 3 * q * 365)
             for series in YEAR]
    return dict(traffic=list(CAPACITY), audio=[max(LAG) - x for x in LAG], bakery=stock)


def fixtures():
    references = optimum()
    result = {}
    for name, xs in references.items():
        def evaluate(vec):
            text = " ".join(map(str, vec)) + "\n"
            score, feedback = grade(name, text)
            assert grade(name, text) == (score, feedback)
            return dict(output=text, score=score, feedback=feedback)

        top = evaluate(xs)
        near = evaluate([xs[0] + 1, *xs[1:]])
        degraded = evaluate(xs[::-1])
        simple = evaluate([50] * 6)
        assert top["score"] > near["score"] > max(degraded["score"], simple["score"])
        invalid = [None, "", "50 50 50 50 50", "1 2 3 4 5 101", "1 2 3 -1 4 5",
                   "1 2 3 4 5 6 7", "1 2 3 4 5 6.5", "1 2 3 4 5 6" + " " * 118]
        if name == "traffic":
            invalid.append("0 0 0 0 0 0")
        assert all(grade(name, x)[0] is None for x in invalid)
        result[name] = dict(reference=top, one_step=near, reversed=degraded,
                            constant=simple, rejected=invalid)
    assert result["traffic"]["reference"]["score"] == sum(CAPACITY)
    assert result["audio"]["reference"]["score"] == 100
    return result


def decision(rows, checks):
    result = {}
    for task in TASKS:
        attempts = [r for r in rows if r["task"] == task]
        scores = [r["turns"][0]["score"] for r in attempts if r["turns"]]
        valid = [x for x in scores if x is not None]
        middle = median(valid) if valid else None
        best = checks[task]["reference"]["score"]
        ratio = middle / best if valid else None
        passed = (len(valid) >= DESIGN["minimum_valid_pilots"]
                  and ratio <= DESIGN["maximum_median_fraction"])
        result[task] = dict(attempts=len(attempts), valid=len(valid), median_first=middle,
                            maximum=best, ratio=ratio, passed=passed)
    return result


if __name__ == "__main__":
    print(json.dumps(fixtures(), indent=2))
