import ast
import re
import sys
from pathlib import Path

errors = []

# Validate standalone Python scripts.
for path in Path(".github/scripts").rglob("*.py"):
    try:
        ast.parse(path.read_text(encoding="utf-8"), filename=str(path))
        print(f"PASS: {path}")
    except SyntaxError as error:
        errors.append(f"{path}: {error}")

# Validate Python heredocs embedded in workflow files.
pattern = re.compile(
    r"(?m)^[ \t]*python3?\s+-\s*<<['\"]?PY['\"]?\s*\n"
    r"(.*?)^[ \t]*PY[ \t]*$",
    re.DOTALL
)

import textwrap

for path in Path(".github/workflows").glob("*.y*ml"):
    content = path.read_text(encoding="utf-8")

    for index, match in enumerate(pattern.finditer(content), start=1):
        try:
            ast.parse(textwrap.dedent(match.group(1)))
            print(f"PASS: {path} (Python block {index})")
        except SyntaxError as error:
            errors.append(f"{path}: Python block {index}: {error}")

if errors:
    for error in errors:
        print(f"FAIL: {error}", file=sys.stderr)

    sys.exit(1)

print("Python syntax validation passed.")