"""Post-measurement check of submission syntax. These workers never enter the fleet numbers."""
import random

from experiment import SECONDS, TASKS, prompt

PLAN = {
    "question": "Does an explicit one-line tool call yield more valid decisions than the fleet instruction?",
    "change": "Replace only the last instruction. Keep the brief, grade, feedback, model, budget and workspace.",
    "rows": ["nanocode", "prime"],
    "formats": ["fleet", "native"],
    "replicates_per_task_and_arm": 3,
    "seed": 20261220,
    "outcome": "Compare valid submissions over all 54 slots per arm per harness. Also count timeouts, invalid files and repeated tool rejections. Report both arms regardless of outcome.",
    "limits": "Nine sandboxes per arm per harness. Six dependent turns per sandbox. No substitution for any measured run."
}


def native_prompt(task, history, harness):
    base = prompt(task, history, harness).rsplit("\n", 1)[0]
    path = f"/home/agent/r{len(history)+1}.txt"
    if harness == "nanocode":
        kind = "JS exec"
        call = 'text(await tools.exec_command({cmd:"echo ? > ' + path + '"}))'
    elif harness == "prime":
        kind = "IPython"
        call = f'open("{path}", "w").write("?")'
    else:
        raise ValueError(harness)
    return (f"{base}\n{kind} now. Replace ? with six space-separated integers 0-100. "
            f"First write counts. Local only. {SECONDS}s.\n{call}")


def panel(assignment):
    rng = random.Random(PLAN["seed"])
    jobs = []
    for _ in range(PLAN["replicates_per_task_and_arm"]):
        for task in TASKS:
            for row in PLAN["rows"]:
                for fmt in PLAN["formats"]:
                    jobs.append((row, task, fmt))
    rng.shuffle(jobs)
    return [dict(assignment(f"write{i:02}", row, task), format=fmt)
            for i, (row, task, fmt) in enumerate(jobs)]
