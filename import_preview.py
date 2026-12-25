"""Preview the reviewed December 20 tracker import without connecting to a database."""
import argparse
import hashlib
import json
from collections import Counter
from datetime import date
from pathlib import Path
from xml.etree import ElementTree as ET
from zipfile import ZipFile

SOURCE = Path.home() / "Documents/sde-tracker/striver_a2z_tracker.ods"
OUTPUT = Path(__file__).with_name("snowball-preview-trees.json")
# Fingerprint the ordered (step, title, difficulty) columns, independent of practice history.
CATALOG_HASH = "816ee6de16b631188c951bafcc80ff171818936a0182629ed4abf375073d628f"
TOPICS = [
    "Basics", "Sorting", "Arrays", "Binary Search", "Strings", "Linked Lists",
    "Recursion", "Bit Manipulation", "Stack & Queues", "Sliding Window / Two Pointers",
    "Heaps", "Greedy", "Binary Trees", "Binary Search Trees", "Graphs",
    "Dynamic Programming", "Tries", "Advanced Strings",
]
# The first source row provides the stable ID and default difficulty and link.
GROUPS = {
    (42, 60): "Factorial of a Number",
    (47, 258): "Print All Divisors",
    (48, 65): "Check for Prime Number",
    (50, 61): "Sum of Array Elements",
    (63, 66): "Reverse an Array",
    (75, 78): "Bubble Sort",
    (76, 79): "Insertion Sort",
    (93, 252): "Single Number",
    (95, 117): "Longest Subarray with Sum K",
    (101, 484): "Best Time to Buy and Sell Stock",
    (119, 339): "Merge Intervals",
    (167, 218): "String to Integer (atoi)",
    (196, 197): "Reverse a Linked List",
    (219, 262): "Pow(x, n)",
    (225, 253): "Power Set",
    (227, 465): "Count Subsets with Sum K",
    (228, 462): "Subset Sum Exists",
    (287, 504): "Maximal Rectangle",
    (326, 468): "Assign Cookies",
    (343, 352): "Preorder, Inorder and Postorder in One Traversal",
    (405, 406): "Cycle Detection in an Undirected Graph",
    (415, 418): "Cycle Detection in a Directed Graph",
    (416, 417): "Topological Sort",
    (438, 440): "Minimum Spanning Tree Weight",
    (490, 492): "Longest Increasing Subsequence",
    (497, 498): "Matrix Chain Multiplication",
}
TRAVERSALS = {
    344: "Recursive Preorder Traversal",
    345: "Recursive Inorder Traversal",
    346: "Recursive Postorder Traversal",
    348: "Iterative Preorder Traversal",
    349: "Iterative Inorder Traversal",
    350: "Iterative Postorder Traversal (2 Stacks)",
    351: "Iterative Postorder Traversal (1 Stack)",
    376: "Morris Preorder Traversal",
    377: "Morris Inorder Traversal",
}
DIFFICULTY = {219: "MEDIUM", 227: "MEDIUM", 228: "MEDIUM"}
# These source links describe a different exercise. Retain originals in sourceRows.
OMIT_LINK = {255, 257, 261, 291}
LINK_FROM = {95: 117, 225: 253, 376: 344}
EXPECTED = {
    "sourceRows": 520, "sourceSolves": 148, "sourceRevisions": 29,
    "topics": 18, "mergeGroups": 26, "problems": 494, "problemTopics": 507,
    "solved": 145, "revisions": 32, "attempts": 177,
}


def read_rows(path):
    with ZipFile(path) as archive:
        sheet = ET.fromstring(archive.read("content.xml")).find(".//{*}table")
    table = "{urn:oasis:names:tc:opendocument:xmlns:table:1.0}"
    text = "{urn:oasis:names:tc:opendocument:xmlns:text:1.0}"
    rows = {}
    for number, row in enumerate(sheet.findall(".//{*}table-row"), 1):
        values = []
        for cell in row:
            for space in cell.iter(text + "s"):
                space.text = " " * int(space.get(text + "c", 1))
            value = "\n".join("".join(p.itertext()) for p in cell.findall(text + "p"))
            repeat = int(cell.get(table + "number-columns-repeated", 1))
            values.extend([value] * min(repeat, 11 - len(values)))
            if len(values) == 11:
                break
        if number == 1:
            if values != ["Step", "Problem", "Difficulty", "Status", "Date Done", "Solved Cold (Y/N)",
                          "Needs Revision (Y/N)", "Last Revised", "Revised Cold", "Notes", "Link"]:
                raise ValueError("Unexpected tracker columns")
            continue
        if any(values):
            if number != len(rows) + 2 or len(values) != 11 or row.get(table + "number-rows-repeated", "1") != "1":
                raise ValueError(f"Unexpected layout at row {number}")
            rows[number] = values
    catalog = json.dumps([row[:3] for row in rows.values()]).encode()
    if hashlib.sha256(catalog).hexdigest() != CATALOG_HASH:
        raise ValueError("Catalog changed. Review row numbers, titles and difficulties before importing.")
    return rows


def make_attempt(number, problem, day, cold, revision, flag="", notes=""):
    if revision and number == 104 and day == "2026-09-24" and not cold:
        cold = "Y"
    if cold not in ("Y", "N", "NN"):
        raise ValueError(f"Missing or invalid cold rating at row {number}")
    assistance, hiccups = "NONE", "NONE"
    if cold != "Y":
        assistance = "SOLUTION" if problem["difficulty"] == "HARD" else "HINT"
        hiccups = "MINOR"
    if not revision and flag in ("YY", "YYY"):
        hiccups = "MAJOR"
    if revision and number == 217 and day == "2026-12-20":
        assistance, hiccups, notes = "NONE", "MINOR", "interleaving"
    return {
        "sourceRow": number, "sourceEvent": "revision" if revision else "solve",
        "problemId": problem["id"], "date": date.fromisoformat(day).isoformat(),
        "assistance": assistance, "hiccups": hiccups, "notes": notes or None,
    }


def preview(rows):
    topics = [{"id": i, "name": name, "position": i} for i, name in enumerate(TOPICS, 1)]
    groups = {n: group for group in GROUPS for n in group}
    problems = {}
    positions = {topic["id"]: {} for topic in topics}
    attempts = []
    sources = []
    for number, row in rows.items():
        step, title, level, status, done, cold, flag, revised, rcold, note, link = row
        group = groups.get(number, (number,))
        pid = group[0]
        if number == pid:
            url = rows[LINK_FROM.get(pid, pid)][10]
            problems[pid] = {
                "id": pid, "title": TRAVERSALS.get(pid, GROUPS.get(group, title)),
                "difficulty": DIFFICULTY.get(pid, level.upper()),
                "practiceUrl": None if pid in OMIT_LINK else url or None,
                "sourceRows": list(group),
            }
        topic = positions[int(step)]
        topic.setdefault(pid, len(topic) + 1)
        sources.append({
            "row": number, "topicId": int(step), "problemId": pid, "title": title,
            "difficulty": level, "url": link, "status": status, "notes": note,
            "dateDone": done, "solvedCold": cold, "needsRevision": flag,
            "lastRevised": revised, "revisedCold": rcold,
        })
        if not done and any((status, cold, flag, revised, rcold, note)):
            raise ValueError(f"History without a solve at row {number}")
        if done:
            notes = [note] if note else []
            if status and status != "Done":
                notes.append(status)
            if number in (196, 218, 253):
                notes.append(f"Source exercise: {title}")
            attempts.append(make_attempt(number, problems[pid], done, cold, False, flag, "\n".join(notes)))
        if revised:
            if revised < done:
                raise ValueError(f"Revision before solve at row {number}")
            attempts.append(make_attempt(number, problems[pid], revised, rcold, True))

    # Append extra links without disturbing the spreadsheet order within each topic.
    for topic_id in (3, 10):
        topic = positions[topic_id]
        topic[281] = len(topic) + 1
    links = [{"topicId": tid, "problemId": pid, "position": position}
             for tid, topic in positions.items() for pid, position in topic.items()]
    attempts.sort(key=lambda a: (a["date"], a["sourceRow"], a["sourceEvent"] == "revision"))
    seen = Counter()
    days = Counter()
    for attempt in attempts:
        pid = attempt["problemId"]
        seen[pid] += 1
        attempt["attemptNumber"] = seen[pid]
        days[pid, attempt["date"]] += 1
    if max(days.values(), default=0) > 1:
        raise ValueError("Multiple attempts for one problem on one day require ordering review")
    summary = {
        "sourceRows": len(rows), "sourceSolves": sum(bool(row[4]) for row in rows.values()),
        "sourceRevisions": sum(bool(row[7]) for row in rows.values()),
        "topics": len(topics), "mergeGroups": len(GROUPS), "problems": len(problems),
        "problemTopics": len(links), "solved": len(seen),
        "revisions": len(attempts) - len(seen), "attempts": len(attempts),
    }
    if summary != EXPECTED:
        raise ValueError(f"Unexpected totals. Review the snapshot before continuing: {summary}")
    return {
        "summary": summary, "timeZone": "Asia/Kolkata", "topics": topics,
        "problems": list(problems.values()), "problemTopics": links,
        "attempts": attempts, "sourceRows": sources,
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--from-reviewed", action="store_true",
                        help="Rebuild from the saved December 20 rows instead of today's spreadsheet")
    if parser.parse_args().from_reviewed:
        original = OUTPUT.with_name("snowball-preview.json").read_bytes()
        if hashlib.sha256(original).hexdigest() != "d7fe045b966fd0a9a3c26902e669b75f9a654cf97dd9df8b267723de86a28427":
            raise ValueError("Expected the reviewed December 20 preview")
        fields = ("topicId", "title", "difficulty", "status", "dateDone", "solvedCold",
                  "needsRevision", "lastRevised", "revisedCold", "notes", "url")
        rows = {row["row"]: [str(row[key]) for key in fields] for row in json.loads(original)["sourceRows"]}
    else:
        rows = read_rows(SOURCE)
    result = preview(rows)
    temporary = OUTPUT.with_suffix(".json.tmp")
    with temporary.open("x", encoding="utf-8") as output:
        temporary.chmod(0o600)
        json.dump(result, output, indent=2, ensure_ascii=False)
        output.write("\n")
    temporary.replace(OUTPUT)
    print(json.dumps(result["summary"], indent=2))
    print(OUTPUT)
