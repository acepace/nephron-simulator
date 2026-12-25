"""Run the offline review in a fresh directory. Keep previous observations intact."""

from pathlib import Path
import hashlib
import json
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parent


def verify(directory):
    screens = [
        json.loads(row)
        for row in (directory / "screens.ndjson").read_text().splitlines()
    ]
    assert len(screens) == len({(z["id"], z["age"]) for z in screens}) == 1152
    assert all(len(z["idx"]) == 30 for z in screens)
    assert "errors 0 []" in (directory / "screens.log").read_text()
    assert not json.loads((directory / "flags.json").read_text())
    scans = json.loads((directory / "paired_ages.json").read_text())
    assert len(scans) == 4
    assert all(not a["failures"] and a["counts"]["pairs"] == 33428 for a in scans)
    assert sum(a["counts"]["readings"] for a in scans) >= 482625
    for suite in ["layers", "states"]:
        assert not json.loads((directory / (suite + ".log")).read_text())["issues"]
    for row in (directory / "cases.log").read_text().splitlines():
        if row.startswith("["):
            assert row.endswith(" 0 []"), row
    for row in (directory / "phone.log").read_text().splitlines():
        if row.startswith("error"):
            raise AssertionError(row)
        stats = json.loads(row[row.index("{") :])
        assert stats["count"] > 0 and stats["min"] >= 24
    pages = (directory / "navigation.log").read_text().splitlines()[1:]
    assert len(pages) == 9
    for row in pages:
        stats = json.loads(row.split(" ", 1)[1])
        assert stats["found"] == stats["required"] == 161 and stats["total"] == 0
    layout = (directory / "layout.log").read_text()
    assert "952 states 0 issues 0 errors" in layout
    markup = (directory / "markup.log").read_text().splitlines()
    assert sum(row.endswith("18 states passed") for row in markup) == 6
    assert any(row.startswith("108 states ") for row in markup)
    scenarios = json.loads((directory / "specimens.json").read_text())
    assert len(scenarios) == 4560
    assert sum(key.startswith("edit/") for key in scenarios) == 528
    assert all(len(digest) == 64 for digest in scenarios.values())
    expected = ROOT.parent / "evidence" / "specimens.json"
    if expected.is_file():
        assert scenarios == json.loads(expected.read_text())
    counts = "developmental specimens 4032 field edits 528 index rows 136800"
    assert counts in (directory / "equivalence.log").read_text()
    systems = json.loads((directory / "systems.json").read_text())
    assert systems["development"] == {"count": 4032, "problems": []}
    updates = (directory / "updates.log").read_text()
    assert "10 single assessments, synchronized views and session recovery passed" in updates
    print("Markup, layout, calculation, case, target and update checks passed.")


def main():
    if len(sys.argv) == 3 and sys.argv[1] == "--check":
        verify(Path(sys.argv[2]))
        return
    html = Path(sys.argv[1] if len(sys.argv) > 1 else "nephron_simulator.html").resolve(
        strict=True
    )
    print("Simulator SHA-256", hashlib.sha256(html.read_bytes()).hexdigest())
    out = Path(tempfile.mkdtemp(prefix="nephron-", dir=Path.cwd()))
    print("Saving observations under", out, flush=True)
    for suite in [
        "acceptance",
        "challenges",
        "examples",
        "systems",
        "navigation",
        "phone",
        "touch",
        "layout",
        "markup",
        "equivalence",
        "updates",
        "cases",
        "interactions",
        "screens",
        "math",
        "directions",
        "layers",
        "states",
    ]:
        cmd = (
            [sys.executable, str(ROOT / "mathcheck.py")]
            if suite == "math"
            else ["node", str(ROOT / (suite + ".cjs")), str(html)]
        )
        if suite == "equivalence":
            baseline = ROOT.parent / "evidence" / "specimens.json"
            if baseline.is_file():
                cmd.append(str(baseline))
        print(suite, flush=True)
        log = out / (suite + ".log")
        with log.open("w") as stream:
            status = subprocess.run(
                cmd, cwd=out, stdout=stream, stderr=subprocess.STDOUT
            )
        if status.returncode:
            print(log.read_text()[-1800:])
            raise SystemExit(status.returncode)
    verify(out)


if __name__ == "__main__":
    main()
