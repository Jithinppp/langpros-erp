#!/usr/bin/env python3
"""Export the WAREHOUSE xlsx (first sheet) to JSON, categorized."""
import zipfile, xml.etree.ElementTree as ET, json, datetime, os

PATH = "/Users/jithin/Downloads/WAREHOUSE_OFFICE EQUIPMENT INVENTORY LANGPROS 04-Nov-2026 (1).xlsx"
NS = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"

z = zipfile.ZipFile(PATH)
root = ET.fromstring(z.read("xl/sharedStrings.xml"))
shared = ["".join(t.text or "" for t in si.iter(f"{NS}t")) for si in root.findall(f"{NS}si")]

wb = ET.fromstring(z.read("xl/workbook.xml"))
rels = ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))
rid2 = {r.get("Id"): r.get("Target") for r in rels}
sh = list(wb.find(f"{NS}sheets"))[0]
target = rid2[sh.get("{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id")]
if not target.startswith("/"):
    target = "xl/" + target
ws = ET.fromstring(z.read(target))

def cv(c):
    t = c.get("t"); v = c.find(f"{NS}v")
    if t == "s" and v is not None and v.text is not None:
        return shared[int(v.text)]
    if t == "inlineStr":
        is_el = c.find(f"{NS}is")
        if is_el is not None:
            return "".join(t.text or "" for t in is_el.iter(f"{NS}t"))
    return v.text if (v is not None and v.text is not None) else ""

def excel_date(serial):
    try:
        n = float(serial)
    except (ValueError, TypeError):
        return None
    dt = datetime.datetime(1899, 12, 30) + datetime.timedelta(days=n)
    return dt.date().isoformat()

def is_data_row(r):
    cat = r["category"].strip()
    desc = r["description"].strip()
    if not cat or not desc:
        return False
    if cat.upper() == "CATEGORY":
        return False
    if "EQUIPMENT INVENTORY" in desc.upper() or "ONSITE" in desc.upper():
        return False
    if desc.lower() == "g":
        return False
    return True

rows = []
for row in ws.iter(f"{NS}row"):
    cells = {}
    for c in row.findall(f"{NS}c"):
        col = "".join(ch for ch in c.get("r") if ch.isalpha())
        cells[col] = cv(c)
    rows.append({
        "category": (cells.get("A") or "").strip(),
        "subcategory": (cells.get("B") or "").strip(),
        "description": (cells.get("C") or "").strip().replace("\n", " "),
        "qty": (cells.get("D") or "").strip(),
        "location": (cells.get("E") or "").strip(),
        "case_no": (cells.get("F") or "").strip(),
        "dims": (cells.get("G") or "").strip(),
        "cm3": (cells.get("H") or "").strip(),
        "m3": (cells.get("I") or "").strip(),
        "weight_kg": (cells.get("J") or "").strip(),
        "supplier": (cells.get("K") or "").strip(),
        "purchase_date_raw": (cells.get("L") or "").strip(),
        "invoice": (cells.get("M") or "").strip().replace("\n", " "),
        "remarks": (cells.get("N") or "").strip().replace("\n", " "),
        "samsung_tag": (cells.get("O") or "").strip(),
    })

data_rows = [r for r in rows if is_data_row(r)]

def valid_supplier(s):
    s = s.strip()
    if not s or s == ".":
        return False
    try:
        float(s); return False
    except ValueError:
        return True

def parse_make(desc):
    brands = ["Bosch", "Sennheiser", "Televic", "Taiden", "Generic", "Master", "Normal", "TourGo", "MCI", "ISO", "EXMAX"]
    for b in brands:
        if desc.startswith(b):
            return b
    return desc.split()[0] if desc.split() else None

out = []
for r in data_rows:
    tag = r["samsung_tag"]
    qty_str = r["qty"] or "1"
    try:
        qty = float(qty_str)
    except ValueError:
        qty = 1.0
    if tag:
        kind = "serialized"
        asset_tag = tag.replace("*", "").replace(" ", "-")
        qty_val = 1
    else:
        kind = "bulk"
        asset_tag = None
        qty_val = int(qty) if qty == int(qty) else qty
    out.append({
        "category": r["category"],
        "subcategory": r["subcategory"],
        "description": r["description"],
        "make": parse_make(r["description"]),
        "quantity": qty_val,
        "kind": kind,
        "asset_tag": asset_tag,
        "location": r["location"] or "Warehouse",
        "case_no": r["case_no"] or None,
        "dimensions": r["dims"] or None,
        "volume_m3": r["m3"] or None,
        "weight_kg": r["weight_kg"] or None,
        "supplier": r["supplier"] if valid_supplier(r["supplier"]) else None,
        "purchase_date": excel_date(r["purchase_date_raw"]) if r["purchase_date_raw"] else None,
        "invoice": r["invoice"] or None,
        "remarks": r["remarks"] or None,
        "samsung_tag": tag or None,
    })

os.makedirs("/Users/jithin/dev/dev/langpros-erp/supabase/seeds", exist_ok=True)
json.dump(out, open("/Users/jithin/dev/dev/langpros-erp/supabase/seeds/warehouse_dubai_seed.json", "w"), indent=2)
print("rows:", len(out))