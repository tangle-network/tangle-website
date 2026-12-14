#!/usr/bin/env python3
"""Verify that a chore-division instance has no EFX allocation, by exhaustive search. Standard library only.

    python3 checker.py 7                 the family instance of the note for n = 7 agents (16 chores)
    python3 checker.py 8 --a 4           the same family with groups of sizes 4 and 4
    python3 checker.py 6 --plain         visit every count table one by one (slow: practical up to n = 6)
    python3 checker.py 6 --drop B        control: one chore fewer (2n+1 chores); an EFX allocation is found and printed
    python3 checker.py --instance f.json any instance: {"costs": [[..], ..], "multiplicity": [..]}

Setting. Agent i has an additive cost c_i >= 0 on chores. An allocation (X_1, .., X_n) of all chores is EFX when
c_i(X_i minus e) <= c_i(X_j) for all agents i, j and every chore e in X_i. Removing a cheapest chore of X_i is the
binding case, so with r_i(S) = c_i(S) - (least cost in S), and r_i(empty) = 0, EFX says r_i(X_i) <= c_i(X_j).

Chores come in kinds; copies of a kind are identical for every agent, so an allocation is a count table: how many
copies of each kind each agent receives. The number of count tables is prod_k C(mult_k + n - 1, n - 1).

Default search. Agents are placed one at a time, agents with the same cost row consecutively. A partial table is
abandoned only for one of three reasons, each of which rules out every completion or loses nothing:
  1. two placed agents already violate an EFX inequality (completions keep both bundles);
  2. a placed agent i has r_i(X_i) > c_i(rest) / q, where q >= 1 agents are still to be placed and "rest" is what
     is left: the cheapest of the q remaining bundles costs i at most that average, so EFX must fail;
  3. agents with the same cost row are interchangeable, so only tables whose bundles are in nondecreasing
     lexicographic order within each such group are visited; every table is a permutation of one of these.
So "EFX allocations found: 0" means that no count table at all is EFX. --plain makes no use of 1-3.
Exit status: 0 when the instance has no EFX allocation, 1 when one is found.
"""
import argparse
import itertools
import json
import math
import sys

KINDS = ("D", "B", "C", "A")


def family(n, a=None):
    """The note's instance: a agents of type X, b = n - a of type Y; chores D x1, B x(a+1), C x(b+1), A x(n-1)."""
    if n < 4:
        raise SystemExit("n must be at least 4")
    if a is None:
        a = 2 if n < 6 else 3
    b = n - a
    if (a, b) == (2, 2):
        x, y = (7, 1, 8, 12), (7, 8, 1, 12)
    elif (a, b) == (2, 3):
        x, y = (12, 2, 13, 20), (7, 7, 1, 12)
    elif a >= 3 and b >= 3:
        x, y = (a + 4, 1, a + 4, 2 * a + 6), (b + 4, b + 4, 1, 2 * b + 6)
    else:
        raise SystemExit("the family needs two groups of size at least 3 (or n = 4, 5 with --a 2)")
    return [x] * a + [y] * b, [1, a + 1, b + 1, n - 1]


def count_tables(mult, n):
    return math.prod(math.comb(m + n - 1, n - 1) for m in mult)


def prepare(costs, mult):
    rows = []
    for c in costs:
        if tuple(c) not in rows:
            rows.append(tuple(c))
    types = sorted(rows.index(tuple(c)) for c in costs)        # agents grouped by cost row
    bundles = list(itertools.product(*(range(m + 1) for m in mult)))
    kinds = range(len(mult))
    cost = [[sum(v[k] * r[k] for k in kinds) for v in bundles] for r in rows]
    rest = [[cost[t][j] - min((rows[t][k] for k in kinds if v[k]), default=0) for j, v in enumerate(bundles)]
            for t in range(len(rows))]
    return rows, types, bundles, cost, rest


def search(costs, mult):
    """Exhaustive search with rules 1-3 of the module text. Returns (nodes, complete tables reached, EFX found, first)."""
    rows, types, bundles, cost, rest = prepare(costs, mult)
    n, kinds, ntypes = len(costs), range(len(mult)), len(rows)
    index = {v: j for j, v in enumerate(bundles)}
    stats = {"nodes": 0, "complete": 0, "efx": 0, "first": None}
    chosen = [None] * n

    def place(s, left, rmax, cmin, low):
        t, last = types[s], s == n - 1
        for j in ([index[left]] if last else range(low, len(bundles))):
            v = bundles[j]
            if not last and any(v[k] > left[k] for k in kinds):
                continue
            stats["nodes"] += 1
            if last:
                stats["complete"] += 1
            if rest[t][j] > cmin[t] or any(rmax[u] > cost[u][j] for u in range(ntypes)):
                continue                                                       # rule 1
            new_rmax = list(rmax)
            new_rmax[t] = max(new_rmax[t], rest[t][j])
            chosen[s] = v
            if last:
                stats["efx"] += 1
                if stats["first"] is None:
                    stats["first"] = list(zip(types, chosen))
                continue
            new_left = tuple(left[k] - v[k] for k in kinds)
            q, jl = n - 1 - s, index[new_left]
            if any(new_rmax[u] * q > cost[u][jl] for u in range(ntypes)):
                continue                                                       # rule 2
            new_cmin = [min(cmin[u], cost[u][j]) for u in range(ntypes)]
            place(s + 1, new_left, new_rmax, new_cmin, j if types[s + 1] == t else 0)   # rule 3

    place(0, tuple(mult), [0] * ntypes, [float("inf")] * ntypes, 0)
    return stats["nodes"], stats["complete"], stats["efx"], stats["first"]


def plain(costs, mult):
    """Every count table, straight from the definition. Returns (tables visited, EFX tables)."""
    n, kinds = len(costs), range(len(mult))

    def splits(k, parts):
        if parts == 1:
            yield (k,)
            return
        for x in range(k + 1):
            for tail in splits(k - x, parts - 1):
                yield (x,) + tail

    def is_efx(table):                                   # table[k][i]: copies of kind k held by agent i
        total = [sum(table[k][i] * costs[j][k] for k in kinds) for j in range(n) for i in range(n)]
        for i in range(n):
            held = [costs[i][k] for k in kinds if table[k][i]]
            if held and total[i * n + i] - min(held) > min(total[i * n + j] for j in range(n)):
                return False
        return True

    visited = found = 0
    for table in itertools.product(*(list(splits(m, n)) for m in mult)):
        visited += 1
        found += is_efx(table)
    return visited, found


def main():
    ap = argparse.ArgumentParser(description="Exhaustive EFX check for chore instances given by kinds of chores.")
    ap.add_argument("n", nargs="?", type=int, help="number of agents: check the note's family instance")
    ap.add_argument("--a", type=int, help="size of the first group in the family (default 2 for n < 6, else 3)")
    ap.add_argument("--instance", help='JSON file {"costs": rows, "multiplicity": copies per kind}')
    ap.add_argument("--drop", choices=KINDS, help="remove one copy of this kind from the family instance (control)")
    ap.add_argument("--plain", action="store_true", help="visit every count table, no pruning")
    args = ap.parse_args()
    if args.instance:
        inst = json.load(open(args.instance))
        costs, mult = [tuple(r) for r in inst["costs"]], list(inst["multiplicity"])
        names = ["k%d" % k for k in range(len(mult))]
    elif args.n:
        costs, mult = family(args.n, args.a)
        names = list(KINDS)
        if args.drop:
            mult[KINDS.index(args.drop)] -= 1
    else:
        ap.error("give n or --instance")
    assert all(len(r) == len(mult) for r in costs) and all(x >= 0 for r in costs for x in r)
    n = len(costs)
    print("agents: %d   chores: %d   kinds %s with copies %s" % (n, sum(mult), ",".join(names), tuple(mult)))
    for row in sorted(set(costs), key=costs.index):
        print("  %d agent(s) with costs %s" % (costs.count(row), row))
    print("count tables in all: %d" % count_tables(mult, n))
    if args.plain:
        visited, found = plain(costs, mult)
        print("plain enumeration: visited %d count tables, EFX: %d" % (visited, found))
    else:
        nodes, complete, found, first = search(costs, mult)
        print("exhaustive search: %d partial tables placed, %d complete tables reached, EFX allocations found: %d"
              % (nodes, complete, found))
        if first:
            rows = sorted(set(costs), key=costs.index)
            print("first EFX allocation (costs row, bundle as copies per kind):")
            for t, v in first:
                print("  %s gets %s" % (rows[t], dict(zip(names, v))))
    print("RESULT: %s" % ("no EFX allocation exists" if not found else "an EFX allocation exists"))
    return 1 if found else 0


if __name__ == "__main__":
    sys.exit(main())
