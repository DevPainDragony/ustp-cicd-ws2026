#!/usr/bin/env python3
"""Conservative policy for the current Vitest game.test.ts format.
Exit 0 = allowed, 1 = manual review. Never execute candidate code.
"""
import argparse
import re
from pathlib import Path

IDENT = r'[A-Za-z_$][A-Za-z0-9_$]*'
IMPORT = re.compile(r"^import \{ ([^\n]+) \} from '\./game';$", re.M)
STRING = r"'(?:[^'\\\r\n]|\\['\\])*'"
VALUE = rf'(?:{STRING}|-?\d+(?:\.\d+)?|true|false|null|undefined|NaN|Number\.NaN)'
OBJECT = rf'\{{\s*{IDENT}\s*:\s*{VALUE}(?:\s*,\s*{IDENT}\s*:\s*{VALUE})*\s*\}}'
ARG = rf'(?:{OBJECT}|{VALUE})'
ARGS = rf'(?:{ARG}(?:\s*,\s*{ARG})*)?'
MATCHER = r'(?:toBe|toBeNull|toBeTruthy|toBeFalsy|toBeUndefined|toEqual|toMatchObject|toContain|toHaveLength)'


def validate(old: str, new: str) -> tuple[bool, str]:
    if old == new:
        return True, 'Unchanged'
    a, b = list(IMPORT.finditer(old)), list(IMPORT.finditer(new))
    if len(a) != 1 or len(b) != 1:
        return False, 'Unsupported game import format'
    before, after = ([x.strip() for x in m[0].group(1).split(',')] for m in (a, b))
    if not all(re.fullmatch(IDENT, x) for x in after) or len(set(after)) != len(after):
        return False, 'Unsupported or duplicate import'
    if [x for x in after if x in before] != before:
        return False, 'Original imports changed'
    for name in set(after) - set(before):
        if re.search(r'(?<![A-Za-z0-9_$])' + re.escape(name) + r'(?![A-Za-z0-9_$])', old) or name in {'Number', 'NaN', 'undefined', 'true', 'false', 'null'}:
            return False, 'New import may shadow an existing identifier'
    # Restore the original import line, then require the entire old file as a prefix.
    normalized = new[:b[0].start()] + a[0].group(0) + new[b[0].end():]
    if not normalized.startswith(old):
        return False, 'Existing test content changed'
    tail = normalized[len(old):]
    # Only permit appended describe groups containing ordinary it blocks with
    # simple expect(gameFunction(literals)).matcher(literals) statements.
    funcs = '|'.join(re.escape(x) for x in after)
    call = rf'(?:{funcs})\s*\(\s*{ARGS}\s*\)(?:(?:\?\.|\.){IDENT})?'
    assertion = rf'\s*expect\(\s*{call}\s*\)\s*\.{MATCHER}\(\s*{ARGS}\s*\)\s*;'
    test = rf"\s*it\(\s*{STRING}\s*,\s*\(\)\s*=>\s*\{{(?:{assertion})+\s*\}}\s*\)\s*;"
    group = rf"\s*describe\(\s*{STRING}\s*,\s*\(\)\s*=>\s*\{{(?:{test})+\s*\}}\s*\)\s*;"
    if len(tail) > 16000 or not re.fullmatch(rf'(?:{group})+\s*', tail):
        return False, 'Unsupported appended test syntax; manual review required'
    return True, 'Original tests preserved; restricted test groups appended'


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('old', type=Path)
    parser.add_argument('new', type=Path)
    args = parser.parse_args()
    ok, reason = validate(args.old.read_text(encoding='utf-8'), args.new.read_text(encoding='utf-8'))
    print(('PASS: ' if ok else 'REVIEW: ') + reason)
    return 0 if ok else 1


if __name__ == '__main__':
    raise SystemExit(main())
