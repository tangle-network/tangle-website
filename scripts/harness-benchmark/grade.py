"""Grade a permutation against the original inputs. Never execute the worker's code."""
import json
import re

from inputs import edges, jobs, points


def schedule(order, times=jobs):
    return max(sum(times[i] for i in order[w::7]) for w in range(7))


def pack(order, sizes=jobs):
    rolls = used = 0
    for i in order:
        if used == 0 or used + sizes[i] > 100:
            rolls += 1
            used = 0
        used += sizes[i]
    return rolls


def tour(order, sites=points):
    total = 0
    for i, j in zip(order, order[1:] + order[:1]):
        x, y = sites[i]
        a, b = sites[j]
        total += abs(x - a) + abs(y - b)
    return total


def wire(order, links=edges):
    position = {item: i for i, item in enumerate(order)}
    return sum(weight * abs(position[u] - position[v]) for u, v, weight in links)


def depots(order, sites=points):
    hubs = [sites[i] for i in order]
    return sum(min(abs(x - a) + abs(y - b) for a, b in hubs) for x, y in sites)


OBJECTIVES = {"schedule": schedule, "pack": pack, "tour": tour, "wire": wire, "depots": depots}


def grade(task, submission):
    if submission is None:
        return None, "No submission"
    if len(submission) > 4096:
        return None, "File exceeds 4096 bytes"
    if not re.fullmatch(r"[\[\]0-9, \n\t\r-]+", submission):
        return None, "Expected only a JSON array of integers"
    try:
        order = json.loads(submission)
    except (ValueError, RecursionError):
        return None, "Invalid JSON"
    length = 4 if task == "depots" else 80
    if not isinstance(order, list) or len(order) != length:
        return None, f"Expected a list of length {length}"
    if any(type(i) is not int or not 0 <= i < 80 for i in order) or len(set(order)) != length:
        return None, f"Include {length} distinct integer indices in 0 through 79"
    return OBJECTIVES[task](order), None
