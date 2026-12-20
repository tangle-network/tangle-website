floors: dict[str, int] = {}


def record(pair: str, tokens: int) -> None:
    previous = floors.get(pair)
    if previous is None or tokens < previous:
        floors[pair] = tokens


def raise_to(pair: str, budget: int) -> int | None:
    floor = floors.get(pair)
    return floor if floor is not None and budget < floor else None


pair = "pi|tangle-router/glm-5.2"
runs = [31_211, 32_296, 47_365, 47_965, 48_253, 62_616]
for tokens in runs:
    record(pair, tokens)
print(raise_to(pair, 20_000))
