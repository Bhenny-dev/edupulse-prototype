import argparse
import csv
import json
import re
from collections import defaultdict
from hashlib import sha256
from pathlib import Path

import pymupdf

root = Path(".data").resolve()
parser = argparse.ArgumentParser(description="Build a private local CIT demo from the reviewed syllabus PDFs.")
parser.add_argument("--syllabi", type=Path, required=True)
parser.add_argument("--blocks", type=Path, default=root / "cit-demo-blocks.csv")
args = parser.parse_args()
folder = args.syllabi.resolve()
allowed = {
    "CP-1.pdf": "8902a99e00b5ed66b034026e373abbd2bfef636b1a03c2836a7bbc34914f5e22",
    "CP-2.pdf": "894b4a8c7b4b958cdea277e5b4cd18f1c950e4f8700dd95243aba7aac87ab441",
    "IT-101-1.pdf": "dccc7bac393e683fc8b8c811fa3d7df867026c9d732999bbd2b84b4653f951d5",
    "IT-102-2.pdf": "ed26d5d8154961dd023d44d2e909ff403d2512139a3617b685a68e7c652df480",
    "IT-103-1.pdf": "b27d8e82d24ab0fa2807dd0383e52aa1f63a70d7a11677f4f00c3d87357db17b",
    "IT-201.pdf": "1b09892ac16d69cf2432f5cb8de0f568075ad62c166988684166ac81641550e4",
    "IT-202.pdf": "0f3cd0db304533bd665bdf066fc87beb76609ff8061965886c3dd499533fb121",
    "IT-204.pdf": "fe2271ea92144f5e39efc8504e261d41377ab00f59c9c653ebae379ef1544cdc",
    "WMAD-303.pdf": "ad2f71a8d662bad504cffdc4400e4f0a1c635a8dfee751089e6599d164ff7d54",
    "WMAD-304.pdf": "ad000e60a0e84a4e67e34cce624b3b36897e62bef9ff3f9ecc77917721e9f99b",
    "WMAD-306.pdf": "e01c28e81a57b669093380f873c517ec6885707850777549d57484f076a46faf",
    "WMADE-1.pdf": "cd7d7ae9d34d116c92ba21dfbae555e2d16f2c25ed374461bfcff7f4154ec39a",
    "WMADE-3.pdf": "ebb4b2664e9a4de2a64c30420fe7d9a015f64a31fb71ab91e669ea7454e282e6",
    "WMADE-4.pdf": "32a72f33f75ea9edaa2437842debaf4f3a212bb7e3e95b1ea83bce90954af561"
}
files = {}
for path in sorted(folder.glob("*.pdf")):
    if path.name not in allowed:
        continue
    if sha256(path.read_bytes()).hexdigest() != allowed[path.name]:
        raise ValueError(f'{path.name} differs from the reviewed PDF; check the outline row mapping.')
    doc = pymupdf.open(path)
    outline = next(index for index, page in enumerate(doc) if 'COURSE OUTLINE' in page.get_text().upper())
    found = []
    for index in range(outline, min(doc.page_count, outline + 3)):
        for table in doc[index].find_tables().tables:
            for row in table.extract():
                if len(row) != 5:
                    continue
                cells = [re.sub(r"\s+", " ", (cell or "").replace("\u200b", "")).strip() for cell in row]
                if cells[2]:
                    found.append(dict(page=index + 1, week=cells[0], outcome=cells[1], topics=cells[2], activities=cells[3], assessment=cells[4]))
    files[path.name] = dict(url=path.as_uri(), rows=found)

sources = files
if not sources:
    parser.error("No reviewed syllabus files found in the supplied folder.")
spec = {
    "CP2": ("CP-2.pdf", [(1, "Capstone scope and expectations", "Draft a brief distinguishing your proposed capstone from a thesis. Identify one project constraint and the evidence you would collect."),
                           (2, "Research ethics review", "For a sample survey, describe the participant consent process, data you need, and what you would submit for ethics review.")]),
    "IT101": ("IT-101-1.pdf", [(1, "Introduction to Computing orientation", "List the first questions you would ask about course expectations, assessment, and classroom policies."),
                              (2, "Computing and its role in society", "Choose a campus service and explain how computing supports its inputs, processing, and output.")]),
    "IT102": ("IT-102-2.pdf", [(3, "Computers and programming languages", "Compare the role of a programming language with the role of the hardware executing the program."),
                               (3, "Programs and execution", "Write steps for turning a simple instruction into a program. Predict an output and describe how to check it.")]),
    "IT103": ("IT-103-1.pdf", [(1, "Quantitative Methods orientation", "Write a learning plan that connects course expectations with a concrete question you could investigate."),
                              (2, "Quantitative methods and types of data", "Choose a campus dataset and classify two variables. Explain which question each variable can answer.")]),
    "IT201": ("IT-201.pdf", [(2, "Foundations of efficiency", "Explain how an array would represent a list of registration requests and trace a simple lookup."),
                           (3, "Array operations and efficiency", "Compare finding an item by scanning a list with testing membership in a set. Identify which operations you would count.")]),
    "IT202": ("IT-202.pdf", [(2, "Network concepts and components", "Draw a small computer network and describe how the connected components contribute to communication."),
                           (3, "Data transmission and binary digits", "Represent a small whole number in binary and explain how the sender and receiver agree on its meaning.")]),
    "IT204": ("IT-204.pdf", [(2, "Introduction to platform technologies", "Describe the hardware and software components of a platform used for a campus service."),
                           (3, "Operating system principles", "Trace what happens from launching an application to when it accesses a file. Identify which steps the operating system manages.")]),
    "WMAD303": ("WMAD-303.pdf", [(2, "Introduction to JavaScript", "Predict what a simple JavaScript expression will display, then compare your result with a browser console run."),
                                 (4, "Variables and data types", "Compare adding two numeric values with joining two text values. Explain what changes after converting the text into numbers.")]),
    "WMAD304": ("WMAD-304.pdf", [(1, "Network management orientation", "Write a learning checklist that connects the class expectations with a network problem you want to understand."),
                                 (2, "Networking fundamentals", "Given a small lab network, sketch the Ethernet connections and list the IPv4 settings each device needs.")]),
    "WMADE1": ("WMADE-1.pdf", [(2, "Multimedia elements and formats", "Choose suitable formats for a poster image, a short audio clip, and a video. Explain the tradeoffs."),
                               (3, "Multimedia authoring tools", "Compare two tools against a task, such as editing raster graphics. State the criteria and explain your choice.")]),
    "WMADE3": ("WMADE-3.pdf", [(2, "Electronic business", "Describe how a small local shop could use electronic business. Compare an advantage with one operational limitation."),
                               (3, "E-commerce models", "Compare a merchant, brokerage, and advertising model. For each, identify who pays and what they receive.")]),
    "WMADE4": ("WMADE-4.pdf", [(1, "Course orientation and learning expectations", "Draft a checklist of course requirements and the evidence you will keep for each one."),
                               (1, "Applying the course requirements", "Use the course requirements to plan a study routine. Explain how you will tell whether it is working.")]),
}

records = defaultdict(list)
csv_bytes = args.blocks.read_bytes()
csv_encoding = "utf-16" if csv_bytes.startswith((b"\xff\xfe", b"\xfe\xff")) else "utf-8-sig"
with args.blocks.open(encoding=csv_encoding, newline="") as handle:
    for row in csv.DictReader(handle):
        records[(row["course_code"], row["course_title"])].append(row["block"])

courses, skipped = [], []
for (code, title), blocks in records.items():
    key = re.sub(r"[^A-Z0-9]", "", code.upper())
    if key in {"WMAD303B", "WMAD303C4"} and "Advanced Web Systems" in title:
        key = "WMAD303"
    if key not in spec or spec[key][0] not in sources:
        skipped.append(f"{code} · {title}")
        continue
    file, weeks = spec[key]
    courses.append(dict(code=code, title=title, blocks=sorted(set(blocks)), file=file, url=sources[file]["url"],
                        weeks=[dict(topic=topic, task=task, **sources[file]["rows"][row]) for row, topic, task in weeks]))

raw = json.dumps(dict(courses=courses, skipped=skipped), ensure_ascii=False).replace("<", "\\u003c")
if not courses:
    parser.error("No class in the CSV matches a supplied reviewed syllabus.")
root.mkdir(exist_ok=True)
template = Path(__file__).with_name("template.html").read_text(encoding="utf-8")
target = root / "CIT-Weeks-1-and-2-Demo-2026-2027.html"
target.write_text(template.replace("__CIT_DEMO_DATA__", raw), encoding="utf-8")
print(f"{len(courses)} course entries, {sum(len(c['blocks']) for c in courses)} displayed class sections, "
      f"{len(skipped)} course entries without a matching source, {len(courses)*2} course-week samples")
