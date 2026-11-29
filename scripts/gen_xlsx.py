#!/usr/bin/env python3
"""Generate an XLSX (import format) from the WAREHOUSE xlsx."""
import zipfile, xml.etree.ElementTree as ET, json, datetime, os, shutil

# reuse parsed data
import sys
sys.path.insert(0, "/Users/jithin/dev/dev/langpros-erp/scripts")
# re-parse quickly
import zipfile as zf
PATH = "/Users/jithin/Downloads/WAREHOUSE_OFFICE EQUIPMENT INVENTORY LANGPROS 04-Nov-2026 (1).xlsx"
NS = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
z = zf.ZipFile(PATH)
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

def valid_supplier(s):
    s = s.strip()
    if not s or s == ".":
        return False
    try:
        float(s); return False
    except ValueError:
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
        "supplier": (cells.get("K") or "").strip(),
        "purchasedate": (cells.get("L") or "").strip(),
        "invoice": (cells.get("M") or "").strip().replace("\n", " "),
        "remarks": (cells.get("N") or "").strip().replace("\n", " "),
        "samsung_tag": (cells.get("O") or "").strip(),
    })

data_rows = [r for r in rows if is_data_row(r)]

# Build CSV-style import rows
header = ["asset_tag","kind","name","category","model","make","serial_number","quantity","min_stock","status","condition","ownership","location","parent_kit","purchase_date","purchase_cost","vendor","invoice_no","case_number","warranty_until","notes"]
out_rows = [header]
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
        asset_tag = ""
        qty_val = int(qty) if qty == int(qty) else qty
    # make
    desc = r["description"]
    brands = ["Bosch", "Sennheiser", "Televic", "Taiden", "Generic", "Master", "Normal", "TourGo", "MCI", "ISO", "EXMAX"]
    make = None
    for b in brands:
        if desc.startswith(b):
            make = b; break
    if make is None:
        make = desc.split()[0] if desc.split() else ""
    model = desc.replace(make, "", 1).strip() if make else desc
    # location
    loc = r["location"] or "Warehouse"
    # supplier
    vendor = r["supplier"] if valid_supplier(r["supplier"]) else ""
    # purchase date
    pdate = excel_date(r["purchasedate"]) if r["purchasedate"] else ""
    # case number
    case_no = r["case_no"] or ""
    out_rows.append([
        asset_tag, kind, "", r["category"], model, make, "", qty_val, 0, "available", "good", "owned",
        loc, "", pdate, "", vendor, r["invoice"], case_no, "", r["remarks"]
    ])

# Write XLSX manually
def make_xlsx(rows, path):
    # shared strings
    strings = []
    str_index = {}
    def get_idx(s):
        s = "" if s is None else str(s)
        if s not in str_index:
            str_index[s] = len(strings)
            strings.append(s)
        return str_index[s]

    # build sheet xml
    sheet_rows = []
    for ri, row in enumerate(rows, start=1):
        cells = []
        for ci, val in enumerate(row, start=1):
            col_letter = ""
            n = ci
            while n > 0:
                n, rem = divmod(n - 1, 26)
                col_letter = chr(65 + rem) + col_letter
            ref = f"{col_letter}{ri}"
            if isinstance(val, (int, float)) and not isinstance(val, bool):
                cells.append(f'<c r="{ref}"><v>{val}</v></c>')
            else:
                idx = get_idx(val)
                cells.append(f'<c r="{ref}" t="s"><v>{idx}</v></c>')
        sheet_rows.append(f'<row r="{ri}">' + "".join(cells) + "</row>")

    sheet_xml = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
        "<sheetData>" + "".join(sheet_rows) + "</sheetData>"
        "</worksheet>"
    )

    # shared strings xml
    si_parts = []
    for s in strings:
        # escape
        esc = s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
        si_parts.append(f"<si><t xml:space=\"preserve\">{esc}</t></si>")
    ss_xml = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" '
        f'count="{len(strings)}" uniqueCount="{len(strings)}">'
        + "".join(si_parts) + "</sst>"
    )

    content_types = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
        '<Default Extension="xml" ContentType="application/xml"/>'
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
        '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
        '<Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/>'
        '</Types>'
    )

    rels = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>'
        '</Relationships>'
    )

    wb_xml = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" '
        'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
        '<sheets><sheet name="Inventory" sheetId="1" r:id="rId1"/></sheets>'
        '</workbook>'
    )

    wb_rels = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>'
        '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/>'
        '</Relationships>'
    )

    with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as zout:
        zout.writestr("[Content_Types].xml", content_types)
        zout.writestr("_rels/.rels", rels)
        zout.writestr("xl/workbook.xml", wb_xml)
        zout.writestr("xl/_rels/workbook.xml.rels", wb_rels)
        zout.writestr("xl/worksheets/sheet1.xml", sheet_xml)
        zout.writestr("xl/sharedStrings.xml", ss_xml)
    print("written", path)

out_path = "/Users/jithin/dev/dev/langpros-erp/supabase/seeds/warehouse_import.xlsx"
make_xlsx(out_rows, out_path)
print("rows:", len(out_rows))