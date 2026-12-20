"""Known optima for tiny cases, degraded alternatives, and the fixed full-size baseline."""
import json
from grade import OBJECTIVES, depots, grade, pack, schedule, tour, wire
from workload import TASKS, prompt

cases = [
    ("schedule", schedule, [6, 4, 4, 4, 4, 4, 1, 4], [1, 0, 2, 3, 4, 5, 7, 6], 6, 10),
    ("pack", pack, [60, 60, 40, 40], [0, 2, 1, 3], 2, 3),
    ("tour", tour, [(0, 0), (1, 1), (0, 1), (1, 0)], [0, 2, 1, 3], 4, 6),
    ("wire", wire, [(0, 2, 1), (2, 1, 1), (1, 3, 1)], [0, 2, 1, 3], 3, 5),
    ("depots", depots, [(x, 0) for x in (0, 1, 10, 20, 40, 41)], [0, 2, 3, 4], 2, 41),
]


def calibrate():
    result = {}
    for task, objective, data, best, optimum, degraded in cases:
        identity = list(range(4 if task == "depots" else 80))
        assert objective(best, data) == optimum
        assert objective(list(range(len(best))), data) == degraded
        examples = [None, "[]", "{}", "[0,", json.dumps(identity[:-1] + [0]),
                    json.dumps(identity[:-1] + [80]), json.dumps([False] + identity[1:]),
                    json.dumps(identity + [80]), " " * 4097]
        refusals = [grade(task, raw) for raw in examples]
        assert all(value is None and reason for value, reason in refusals)
        baseline = [grade(task, json.dumps(identity))[0] for _ in range(3)]
        assert len(set(baseline)) == 1 and baseline[0] > 0
        assert OBJECTIVES[task](identity) == baseline[0]
        assert str(baseline[0]) in prompt(task, 2, {"score": baseline[0]})
        result[task] = dict(optimum=optimum, degraded=degraded, identity=baseline,
                            invalid=[reason for _, reason in refusals])
    assert set(result) == set(TASKS)
    return result


if __name__ == "__main__":
    print(json.dumps(calibrate()))
