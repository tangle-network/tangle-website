"""Independent lower bounds. A matching valid output certifies optimality."""
import itertools
import json
import math
from pathlib import Path

from inputs import jobs, points


def depot_minimum():
    # Enumerate every four-site subset. Stop summing when it cannot improve the incumbent.
    d = [[abs(x - a) + abs(y - b) for a, b in points] for x, y in points]
    best = math.inf
    for i, j, k in itertools.combinations(range(79), 3):
        near = [min(a, b, c) for a, b, c in zip(d[i], d[j], d[k])]
        for fourth in range(k + 1, 80):
            value = 0
            for a, b in zip(near, d[fourth]):
                value += min(a, b)
                if value >= best:
                    break
            else:
                best = value
    return best


def tour_bound():
    # Every vertex in a tour has degree two. A tour also crosses every
    # nonempty proper cut at least twice. Charge the two endpoints of each
    # edge plus the prices of its cuts, then subtract all possible overcharges.
    cert = json.loads(Path(__file__).with_name("tour-certificate.json").read_text())
    scale, prices, cuts = cert["scale"], cert["prices"], cert["cuts"]
    vertices = set(range(len(points)))
    assert len(prices) == len(vertices) and all(type(x) is int for x in prices)
    assert type(scale) is int and scale > 0
    assert all(set() < set(side) < vertices and type(p) is int and p >= 0 for side, p in cuts)
    lower = 2 * (sum(prices) + sum(p for _, p in cuts))
    for u, v in itertools.combinations(vertices, 2):
        price = prices[u] + prices[v] + sum(p for side, p in cuts if (u in side) != (v in side))
        actual = sum(abs(x - y) for x, y in zip(points[u], points[v]))
        lower -= max(0, price - scale * actual)
    return -(-lower // scale)


def bounds():
    # A piece >=60 cannot share a roll with a piece >=41. Give it weight 100,
    # ignore lengths <=40 and charge the remaining pieces their actual length.
    # Every legal roll then has weight <=100.
    weight = sum(100 if n >= 60 else n if n >= 41 else 0 for n in jobs)
    return {
        "schedule": math.ceil(sum(jobs) / 7),
        "pack": math.ceil(weight / 100),
        "tour": tour_bound(),
        "depots": depot_minimum(),
    }


if __name__ == "__main__":
    print(json.dumps(bounds()))
