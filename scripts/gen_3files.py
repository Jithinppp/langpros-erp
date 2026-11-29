#!/usr/bin/env python3
"""Generate 3 SQL seed files from WAREHOUSE xlsx with the industry taxonomy."""
import zipfile, xml.etree.ElementTree as ET, uuid, datetime, os

PATH = "/Users/jithin/Downloads/WAREHOUSE_OFFICE EQUIPMENT INVENTORY LANGPROS 04-Nov-2026 (1).xlsx"
NS = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
OUT = "/Users/jithin/dev/dev/langpros-erp/supabase/seeds"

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
    if t == "s" and v is not None and v.text is not None: return shared[int(v.text)]
    if t == "inlineStr":
        is_el = c.find(f"{NS}is")
        if is_el is not None: return "".join(t.text or "" for t in is_el.iter(f"{NS}t"))
    return v.text if (v is not None and v.text is not None) else ""

def excel_date(s):
    try:
        n = float(s)
    except (ValueError, TypeError):
        return None
    return (datetime.datetime(1899, 12, 30) + datetime.timedelta(days=n)).date().isoformat()

def is_data_row(r):
    cat = r["category"].strip(); desc = r["description"].strip()
    if not cat or not desc: return False
    if cat.upper() == "CATEGORY": return False
    if "EQUIPMENT INVENTORY" in desc.upper() or "ONSITE" in desc.upper(): return False
    if desc.lower() == "g": return False
    return True

def valid_supplier(s):
    s = s.strip()
    if not s or s == ".": return False
    try:
        float(s); return False
    except ValueError:
        return True

def uid(): return str(uuid.uuid4())
def esc(s): return (s or "").replace("'", "''").replace("\n", " ").strip()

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
        "m3": (cells.get("I") or "").strip(),
        "weight": (cells.get("J") or "").strip(),
        "supplier": (cells.get("K") or "").strip(),
        "purchasedate": (cells.get("L") or "").strip(),
        "invoice": (cells.get("M") or "").strip().replace("\n", " "),
        "remarks": (cells.get("N") or "").strip().replace("\n", " "),
        "samsung_tag": (cells.get("O") or "").strip(),
    })
data_rows = [r for r in rows if is_data_row(r)]

brands = ["Bosch", "Sennheiser", "Televic", "Taiden", "Generic", "Master", "Normal", "TourGo", "MCI", "ISO", "EXMAX", "Avonic", "Blackmagic", "Black", "Samsung"]
def parse_make(desc):
    for b in brands:
        if desc.startswith(b):
            return b
    return desc.split()[0] if desc.split() else None

# ---- taxonomy mapping ----
# top-level taxonomy (industry standard)
TOP_LEVELS = [
    "Interpretation", "Audio", "Video", "IT", "Electrical", "Consumables",
    "Lighting", "Staging & Rigging", "Apparel & PPE", "Health & Safety",
]
# map XLSX category -> top-level
CAT_MAP = {
    "Interpretation": "Interpretation",
    "Audio": "Audio",
    "Video": "Video",
    "IT": "IT",
    "Electrical": "Electrical",
    "General": "Staging & Rigging",
    "Consumables": "Consumables",
    "Health & Safety": "Health & Safety",
    "Color Code": "Apparel & PPE",
    "Yellow": "Apparel & PPE",
    "Red": "Apparel & PPE",
    "White": "Apparel & PPE",
    "Blue": "Apparel & PPE",
}

# IDs
loc_ids = {}
for loc in ["Warehouse", "Office"]:
    loc_ids[loc] = uid()
sup_ids = {}
for s in sorted({r["supplier"] for r in data_rows if valid_supplier(r["supplier"])}):
    sup_ids[s] = uid()

# categories: top-level + subcategories
# top-level ids
top_ids = {t: uid() for t in TOP_LEVELS}
# subcategory id keyed by (top, subname)
sub_ids = {}
def sub_name(r):
    # apparel color rows: use the color/category as subcategory
    cat = r["category"]
    if cat in ("Color Code", "Yellow", "Red", "White", "Blue"):
        return cat if cat != "Color Code" else "Cable color codes"
    return r["subcategory"] or r["category"]

for r in data_rows:
    top = CAT_MAP.get(r["category"], "General")
    if top not in top_ids:
        top = "General"
        if top not in top_ids:
            top_ids[top] = uid()
    sn = sub_name(r)
    key = (top, sn)
    if key not in sub_ids:
        sub_ids[key] = uid()

# models: unique description
models_map = {}
for r in data_rows:
    desc = r["description"]
    if desc not in models_map:
        models_map[desc] = uid()

# flight cases: unique case_no
case_ids = {}
for r in data_rows:
    c = r["case_no"]
    if c and c not in case_ids:
        loc = r["location"] or "Warehouse"
        if loc not in loc_ids:
            loc = "Warehouse"
        case_ids[c] = (uid(), loc)

# ---------- FILE 1: catalog (taxonomy + models + locations + suppliers + flight cases) ----------
out1 = []
out1.append("-- Catalog seed (taxonomy). Run FIRST.")
out1.append("-- Categories (nested), models, locations, suppliers, flight cases (unit_cases).")
out1.append("begin;")
out1.append("")
out1.append("-- Locations")
for loc, lid in loc_ids.items():
    out1.append(f"insert into public.locations (id, name) values ('{lid}', '{loc}') on conflict (id) do nothing;")
out1.append("")
out1.append("-- Suppliers")
for s, sid in sup_ids.items():
    out1.append(f"insert into public.suppliers (id, name) values ('{sid}', '{esc(s)}') on conflict (id) do nothing;")
out1.append("")
out1.append("-- Top-level categories (sort_order = priority, expensive first)")
for i, t in enumerate(TOP_LEVELS):
    out1.append(f"insert into public.categories (id, name, sort_order) values ('{top_ids[t]}', '{t}', {i}) on conflict (id) do nothing;")
out1.append("")
out1.append("-- Subcategories (inherit parent sort_order)")
for (top, sn), sid in sub_ids.items():
    tid = top_ids[top]
    out1.append(f"insert into public.categories (id, name, parent_id, sort_order) values ('{sid}', '{esc(sn)}', '{tid}', (select sort_order from public.categories where id = '{tid}')) on conflict (id) do nothing;")
out1.append("")
out1.append("-- Models")
for desc, mid in models_map.items():
    rep = next(r for r in data_rows if r["description"] == desc)
    cat = rep["category"]
    top = CAT_MAP.get(cat, "General")
    if top not in top_ids:
        top = "General"
    sn = sub_name(rep)
    cid = sub_ids.get((top, sn), top_ids[top])
    make = parse_make(desc)
    make_sql = f"'{make}'" if make else "null"
    weight = rep["weight"] or None
    # weight must be numeric; sizes like "XXL" go to null
    try:
        float(weight) if weight else None
        weight_sql = weight if weight else "null"
    except (ValueError, TypeError):
        weight_sql = "null"
    dims = rep["dims"] or None
    dims_sql = f"'{esc(dims)}'" if dims else "null"
    out1.append(f"insert into public.models (id, name, make, category_id, weight_kg, dimensions) values ('{mid}', '{esc(desc)}', {make_sql}, '{cid}', {weight_sql}, {dims_sql}) on conflict (id) do nothing;")
out1.append("")
out1.append("-- Flight cases (unit_cases) from CASE NUMBER column")
for c, (cid, loc) in case_ids.items():
    locid = loc_ids.get(loc, loc_ids["Warehouse"])
    code = f"CASE-{c}"
    out1.append(f"insert into public.unit_cases (id, code, name, location_id) values ('{cid}', '{code}', 'Case {c}', '{locid}') on conflict (id) do nothing;")
out1.append("")
out1.append("commit;")
open(os.path.join(OUT, "1_catalog_taxonomy.sql"), "w").write("\n".join(out1))

# ---------- FILE 2: serialized + bulk assets ----------
out2 = []
out2.append("-- Assets seed (serialized + bulk). Run SECOND (after catalog).")
out2.append("begin;")
out2.append("")
for r in data_rows:
    desc = r["description"]
    mid = models_map[desc]
    cat = r["category"]
    top = CAT_MAP.get(cat, "General")
    if top not in top_ids:
        top = "General"
    sn = sub_name(r)
    cid = sub_ids.get((top, sn), top_ids[top])
    loc = r["location"] or "Warehouse"
    if loc not in loc_ids:
        loc = "Warehouse"
    locid = loc_ids[loc]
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
    inv_sql = f"'{esc(invoice)}'" if invoice else "null"
    remarks = r["remarks"] or None
    remarks_sql = f"'{esc(remarks)}'" if remarks else "null"
    pdate = excel_date(r["purchasedate"]) if r["purchasedate"] else None
    pdate_sql = f"'{pdate}'" if pdate else "null"
    if tag:
        kind = "serialized"
        asset_tag = tag.replace("*", "").replace(" ", "-")
        qty_val = 1
    else:
        kind = "bulk"
        asset_tag = None
        qty_val = int(qty) if qty == int(qty) else qty
    aid = uid()
    tag_sql = f"'{asset_tag}'" if asset_tag else "null"
    name_esc = esc(desc)
    out2.append(
        f"insert into public.assets (id, name, kind, model_id, quantity, min_stock, status, condition, ownership, location_id, supplier_id, invoice_no, purchase_date, notes, asset_tag) "
        f"values ('{aid}', '{name_esc}', '{kind}', '{mid}', {qty_val}, 0, 'available', 'good', 'owned', '{locid}', {sid_sql}, {inv_sql}, {pdate_sql}, {remarks_sql}, {tag_sql}) on conflict (id) do nothing;"
    )
out2.append("")
out2.append("commit;")
open(os.path.join(OUT, "2_serialized_and_bulk_assets.sql"), "w").write("\n".join(out2))

# ---------- FILE 3: numbered units (items in flight cases) ----------
out3 = []
out3.append("-- Numbered units seed (items assigned to flight cases). Run THIRD.")
out3.append("-- One row per unit in a case (qty expands to N units).")
out3.append("begin;")
out3.append("")
counter = 0
for r in data_rows:
    case_no = r["case_no"]
    if not case_no:
        continue
    qty_str = r["qty"] or "1"
    try:
        qty = int(float(qty_str))
    except ValueError:
        qty = 1
    if qty < 1:
        qty = 1
    cid, loc = case_ids[case_no]
    locid = loc_ids.get(loc, loc_ids["Warehouse"])
    desc = r["description"]
    mid = models_map[desc]
    tag = r["samsung_tag"]
    serial = tag.replace("*", "").replace(" ", "-") if tag else None
    for i in range(qty):
        counter += 1
        code = f"NU-{counter:05d}"
        serial_sql = f"'{serial}'" if serial and i == 0 else "null"
        out3.append(
            f"insert into public.numbered_units (id, code, model_id, location_id, case_id, serial_number, status) "
            f"values ('{uid()}', '{code}', '{mid}', '{locid}', '{cid}', {serial_sql}, 'available') on conflict (code) do nothing;"
        )
out3.append("")
out3.append("commit;")
open(os.path.join(OUT, "3_numbered_units.sql"), "w").write("\n".join(out3))

print("done")
print("catalog: locations", len(loc_ids), "suppliers", len(sup_ids), "top cats", len(top_ids), "sub cats", len(sub_ids), "models", len(models_map), "cases", len(case_ids))
print("assets:", len(data_rows))
print("numbered units:", counter)