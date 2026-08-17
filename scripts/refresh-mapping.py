#!/usr/bin/env python3
"""
Rebuilds ward-mapping-old-to-new.json from VietMap's old-to-new administrative
mapping spreadsheet (https://github.com/vietmap-company/vietnam_administrative_address).

Requires: pip install openpyxl

Usage:
    python3 scripts/refresh-mapping.py [path/to/mapping.xlsx]

If no path is given, downloads the current mapping file from GitHub first.
"""
import json
import sys
import urllib.request
from collections import defaultdict
from pathlib import Path

import openpyxl

MAPPING_URL = (
    "https://raw.githubusercontent.com/vietmap-company/"
    "vietnam_administrative_address/main/admin_mapping/admin_mapping_old_to_new_10_25.xlsx"
)
OUT_DIR = Path(__file__).resolve().parent.parent / "src" / "data"


def download_mapping(dest):
    print(f"Downloading {MAPPING_URL} ...")
    urllib.request.urlretrieve(MAPPING_URL, dest)


def main():
    if len(sys.argv) > 1:
        xlsx_path = Path(sys.argv[1])
    else:
        xlsx_path = Path(__file__).resolve().parent / "_mapping_download.xlsx"
        download_mapping(xlsx_path)

    wb = openpyxl.load_workbook(xlsx_path, read_only=True)
    ws = wb["admin_mapping"]

    mapping = defaultdict(dict)
    for row in ws.iter_rows(min_row=2, values_only=True):
        if row[4] is None:
            continue
        old_ward_id = str(row[4])
        new_province_id = str(row[6])
        new_province_name = row[7]
        new_ward_id = str(row[8])
        new_ward_name = row[9]

        mapping[old_ward_id][new_ward_id] = {
            "province_code": new_province_id,
            "province_name": new_province_name,
            "ward_code": new_ward_id,
            "ward_name": new_ward_name,
        }

    out = {old_ward_id: list(candidates.values()) for old_ward_id, candidates in mapping.items()}

    out_path = OUT_DIR / "ward-mapping-old-to-new.json"
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))

    single = sum(1 for v in out.values() if len(v) == 1)
    multi = sum(1 for v in out.values() if len(v) > 1)
    print(f"Wrote {out_path}")
    print(f"{len(out)} old wards mapped ({single} deterministic, {multi} ambiguous)")


if __name__ == "__main__":
    main()
