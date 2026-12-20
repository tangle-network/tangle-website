"""The same 80 jobs, locations and components in every workspace."""

jobs = [1 + (37 * i * i + 19 * i + 53) % 97 for i in range(80)]
points = [((61 * i + 193) % 997, (73 * i * i + 29 * i + 11) % 991) for i in range(80)]
edges = [
    (i, j, 1 + (17 * i + 31 * j) % 9)
    for i in range(80) for j in range(i + 1, 80)
    if (i * i + 7 * i * j + 11 * j * j + 67 * i + 59 * j + 13) % 113 < 9
]
