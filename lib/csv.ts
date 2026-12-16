// Dependency-free CSV parse/serialize. Handles quoted fields, escaped quotes,
// and commas/newlines inside quotes (RFC-4180-ish).

export const CSV_COLUMNS = [
  "asset_tag",
  "kind",
  "name",
  "category",
  "model",
  "make",
  "serial_number",
  "quantity",
  "min_stock",
  "status",
  "condition",
  "ownership",
  "location",
  "parent_kit",
  "purchase_date",
  "purchase_cost",
  "vendor",
  "invoice_no",
  "case_number",
  "warranty_until",
  "notes",
  "barcode",
  "supplier_serial",
] as const;

// Added in 0043; older sheets without these columns still import.
export const OPTIONAL_CSV_COLUMNS = ["barcode", "supplier_serial"] as const;

export function parseCsv(input: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < input.length; i++) {
    const char = input[i];

    if (inQuotes) {
      if (char === '"') {
        if (input[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"' && field === "") {
      inQuotes = true;
    } else if (char === '"') {
      // A quote inside an unquoted field is literal (shop data has inch marks
      // like 12" speaker). Opening a quote here would swallow the rest of the file.
      field += char;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (char === "\r") {
      // swallowed; \n ends the row
    } else {
      field += char;
    }
  }

  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  // Drop a single trailing empty row from a final newline.
  if (rows.length > 0) {
    const last = rows[rows.length - 1];
    if (last.length === 1 && last[0] === "") rows.pop();
  }

  return rows;
}

function escapeField(value: string): string {
  // A cell starting with = + - @ is a formula to a spreadsheet. Prefix a
  // quote so exported names and notes never execute on open.
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function toCsv(rows: string[][]): string {
  return rows.map((row) => row.map(escapeField).join(",")).join("\r\n") + "\r\n";
}
