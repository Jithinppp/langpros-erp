#!/usr/bin/env python3
"""Generate a SQL seed from the WAREHOUSE xlsx (first sheet)."""
import zipfile, xml.etree.ElementTree as ET, uuid, re, datetime

PATH = "/Users/jithin/Downloads/WAREHOUSE_OFFICE EQUIPMENT INVENTORY LANGPROS 04-Nov-2026 (1).xlsx"
NS = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"

z = zipfile.ZipFile(PATH)
root = ET.fromstring(z.read("xl/sharedStrings.xml"))
shared = []
for si in root.findall(f"{NS}si"):
    shared.append("".join(t.text or "" for t in si.iter(f"{NS}t")))

wb = ET.fromstring(z.read("xl/workbook.xml"))
rels = ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))
rid2target = {r.get("Id"): r.get("Target") for r in rels}
sheets = wb.find(f"{NS}sheets")
# first sheet
sh = list(sheets.findall(f"{NS}sheet"))[0]
rid = sh.get("{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id")
target = rid2target[rid]
if not target.startswith("/"):
    target = "xl/" + target
ws = ET.fromstring(z.read(target))

def cell_val(c):
    t = c.get("t")
    v = c.find(f"{NS}v")
    if t == "s" and v is not None and v.text is not None:
        return shared[int(v.text)]
    if t == "inlineStr":
        is_el = c.find(f"{NS}is")
        if is_el is not None:
            return "".join(t.text or "" for t in is_el.iter(f"{NS}t"))
    if v is not None and v.text is not None:
        return v.text
    return ""

def excel_date(serial):
    # Excel serial -> ISO date (1900 system)
    try:
        n = float(serial)
    except (ValueError, TypeError):
        return None
    # days since 1899-12-30
    dt = datetime.datetime(1899, 12, 30) + datetime.timedelta(days=n)
    return dt.date().isoformat()

rows = []
for row in ws.iter(f"{NS}row"):
    cells = {}
    for c in row.findall(f"{NS}c"):
        ref = c.get("r")
        col = "".join(ch for ch in ref if ch.isalpha())
        cells[col] = cell_val(c).strip()
    # map columns
    rows.append({
        "category": cells.get("A", ""),
        "subcategory": cells.get("B", ""),
        "description": cells.get("C", ""),
        "qty": cells.get("D", ""),
        "location": cells.get("E", ""),
        "case_no": cells.get("F", ""),
        "dims": cells.get("G", ""),
        "cm3": cells.get("H", ""),
        "m3": cells.get("I", ""),
        "weight": cells.get("J", ""),
        "supplier": cells.get("K", ""),
        "purchasedate": cells.get("L", ""),
        "invoice": cells.get("M", ""),
        "remarks": cells.get("N", ""),
        "samsung_tag": cells.get("O", ""),
    })

# filter header/empty
def is_data_row(r):
    cat = r["category"].strip()
    desc = r["description"].strip()
    if not cat or not desc:
        return False
    if cat.upper() == "CATEGORY":
        return False
    if "EQUIPMENT INVENTORY" in desc.upper() or "ONSITE" in desc.upper():
        return False
    # skip the "g" artifact row (row 3)
    if desc.lower() == "g":
        return False
    return True

data_rows = [r for r in rows if is_data_row(r)]

# IDs
loc_ids = {}
sup_ids = {}
cat_ids = {}
model_ids = {}
asset_ids = []
case_ids = {}

def uid():
    return str(uuid.uuid4())

# Locations
locations = ["Warehouse", "Office"]
for loc in locations:
    loc_ids[loc] = uid()

# Suppliers (unique)
def valid_supplier(s):
    s = s.strip()
    if not s or s == ".":
        return False
    # exclude purely numeric artifacts
    try:
        float(s)
        return False
    except ValueError:
        pass
    return True

suppliers = sorted({r["supplier"] for r in data_rows if valid_supplier(r["supplier"])})
for s in suppliers:
    sup_ids[s] = uid()

# Categories (unique CATEGORY)
categories = sorted({r["category"] for r in data_rows if r["category"]})
for c in categories:
    cat_ids[c] = uid()

# Models: unique (category, description) -> model
# parse make from description: first token often brand
def parse_make(desc):
    # brand is usually first word(s) before model number
    brands = ["Bosch", "Sennheiser", "Televic", "Taiden", "Generic", "Master", "Normal", "TourGo", "MCI", "ISO", "EXMAX", "OCSASERVICE"]
    for b in brands:
        if desc.startswith(b):
            return b
    # fallback: first word
    return desc.split()[0] if desc.split() else None

models_map = {}  # key: description -> model id
for r in data_rows:
    desc = r["description"]
    if desc not in models_map:
        models_map[desc] = uid()

# Flight cases: unique case_no (non-empty)
cases = sorted({r["case_no"] for r in data_rows if r["case_no"]})
for c in cases:
    # location from first row with that case
    loc = next((r["location"] for r in data_rows if r["case_no"] == c and r["location"]), "Warehouse")
    case_ids[c] = (uid(), loc)

# Now generate SQL
out = []
out.append("-- Seed generated from WAREHOUSE_OFFICE EQUIPMENT INVENTORY LANGPROS 04-Nov-2026 (1).xlsx")
out.append("-- First sheet: 'Interpreting Equipment in DUBAI'")
out.append("-- Categorization: Samsung tag present => serialized (kind='serialized', qty=1, asset_tag=tag)")
out.append("--                no tag, qty>1 => bulk (kind='bulk', quantity=qty)")
out.append("--                no tag, qty=1 => bulk (quantity=1) [no individual tag]")
out.append("")
out.append("begin;")
out.append("")

# Locations
out.append("-- Locations")
for loc, lid in loc_ids.items():
    out.append(f"insert into public.locations (id, name) values ('{lid}', '{loc.replace(chr(39), chr(39)+chr(39))}') on conflict (id) do nothing;")

# Suppliers
out.append("")
out.append("-- Suppliers")
for s, sid in sup_ids.items():
    esc = s.replace("'", "''")
    out.append(f"insert into public.suppliers (id, name) values ('{sid}', '{esc}') on conflict (id) do nothing;")

# Categories
out.append("")
out.append("-- Categories")
for c, cid in cat_ids.items():
    esc = c.replace("'", "''")
    out.append(f"insert into public.categories (id, name) values ('{cid}', '{esc}') on conflict (id) do nothing;")

# Models
out.append("")
out.append("-- Models")
for desc, mid in models_map.items():
    # find a representative row for this model
    rep = next(r for r in data_rows if r["description"] == desc)
    cat = rep["category"]
    cid = cat_ids.get(cat)
    make = parse_make(desc)
    make_sql = f"'{make}'" if make else "null"
    weight = rep["weight"] or None
    weight_sql = weight if weight else "null"
    dims = rep["dims"] or None
    dims_sql = f"'{dims.replace(chr(39),chr(39)+chr(39))}'" if dims else "null"
    desc = desc.replace("\n", " ").strip()
    esc_desc = desc.replace("'", "''")
    out.append(
        f"insert into public.models (id, name, make, category_id, weight_kg, dimensions) "
        f"values ('{mid}', '{esc_desc}', {make_sql}, '{cid}', {weight_sql}, {dims_sql}) on conflict (id) do nothing;"
    )

# Flight cases (unit_cases)
out.append("")
out.append("-- Flight cases (unit_cases) from CASE NUMBER column")
for c, (cid, loc) in case_ids.items():
    locid = loc_ids.get(loc, loc_ids["Warehouse"])
    esc_code = f"FLC-{c}" if not c.startswith("FLC") else c
    # case code in xlsx is just a number like "1", "4", "25" -> make FLC-00001 style? Keep as given prefixed
    code = f"CASE-{c}"
    out.append(
        f"insert into public.unit_cases (id, code, name, location_id) "
        f"values ('{cid}', '{code}', 'Case {c}', '{locid}') on conflict (id) do nothing;"
    )

# Assets
out.append("")
out.append("-- Assets (serialized if Samsung tag present, else bulk)")
for r in data_rows:
    desc = r["description"]
    mid = models_map[desc]
    cat = r["category"]
    cid = cat_ids.get(cat)
    loc = r["location"] or "Warehouse"
    if loc not in loc_ids:
        loc = "Warehouse"
    locid = loc_ids.get(loc, loc_ids["Warehouse"])
    supplier = r["supplier"]
    sid = sup_ids.get(supplier) if valid_supplier(supplier) else None
    sid_sql = f"'{sid}'" if sid else "null"
    qty_str = r["qty"] or "1"
    try:
        qty = float(qty_str)
    except ValueError:
        qty = 1.0
    tag = r["samsung_tag"]
    invoice = (r["invoice"] or "").replace("\n", " ").strip() or None
    inv_sql = f"'{invoice.replace(chr(39),chr(39)+chr(39))}'" if invoice else "null"
    remarks = (r["remarks"] or "").replace("\n", " ").strip() or None
    remarks_sql = f"'{remarks.replace(chr(39),chr(39)+chr(39))}'" if remarks else "null"
    pdate = excel_date(r["purchasedate"]) if r["purchasedate"] else None
    pdate_sql = f"'{pdate}'" if pdate else "null"
    dims = r["dims"] or None
    # categorize
    if tag:
        kind = "serialized"
        asset_tag = tag.replace("*Tag ", "TAG-").replace(" ", "")
        # normalize tag like *Tag 5 -> TAG-5
        asset_tag = tag.replace("*", "").replace(" ", "-")
        qty_val = 1
    else:
        kind = "bulk"
        asset_tag = None
        qty_val = int(qty) if qty == int(qty) else qty
    aid = uid()
    asset_ids.append(aid)
    tag_sql = f"'{asset_tag}'" if asset_tag else "null"
    name_esc = desc.replace("'", "''")
    out.append(
        f"insert into public.assets (id, name, kind, model_id, quantity, min_stock, status, condition, ownership, location_id, supplier_id, invoice_no, purchase_date, notes, asset_tag) "
        f"values ('{aid}', '{name_esc}', '{kind}', '{mid}', {qty_val}, 0, 'available', 'good', 'owned', '{locid}', {sid_sql}, {inv_sql}, {pdate_sql}, {remarks_sql}, {tag_sql}) on conflict (id) do nothing;"
    )

out.append("")
out.append("commit;")
out.append("")

sql = "\n".join(out)
open("/Users/jithin/dev/dev/langpros-erp/supabase/seeds/warehouse_dubai_seed.sql", "w").write(sql) if False else None
import os
os.makedirs("/Users/jithin/dev/dev/langpros-erp/supabase/seeds", exist_ok=True)
open("/Users/jithin/dev/dev/langpros-erp/supabase/seeds/warehouse_dubai_seed.sql", "w").write(sql)
print("written")
print("rows:", len(data_rows))
print("categories:", len(categories))
print("suppliers:", len(suppliers))
print("models:", len(models_map))
print("cases:", len(case_ids))
print("assets:", len(asset_ids))