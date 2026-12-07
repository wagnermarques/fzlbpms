"""xlsx <-> CSV conversion (§1.5 #6): Excel handling stays in fzl-gis, Karaf
works with CSV only.

xlsx -> CSV: first (or named) sheet, cell values as text; integral floats lose
the ".0" (Excel stores CEPs and numbers as floats), dates become ISO-8601,
trailing empty rows and columns are dropped.
CSV -> xlsx: every cell is written as text, except decimals with a dot
(latitude, longitude, scores), which become numbers. Plain integers stay text
so CEPs keep their leading zero.
"""
from __future__ import annotations

import csv
import datetime as dt
import io
import re

from openpyxl import Workbook, load_workbook
from openpyxl.cell import WriteOnlyCell
from openpyxl.cell.cell import ILLEGAL_CHARACTERS_RE

MAX_BYTES = 20 * 1024 * 1024
_DECIMAL = re.compile(r"-?\d+\.\d+")


class TabularError(ValueError):
    pass


def _cell_text(v) -> str:
    if v is None:
        return ""
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, float) and v.is_integer():
        return str(int(v))
    if isinstance(v, (dt.datetime, dt.date, dt.time)):
        return v.isoformat()
    return str(v)


def xlsx_to_csv(data: bytes, sheet: str | None = None, delimiter: str = ",") -> str:
    try:
        wb = load_workbook(io.BytesIO(data), read_only=True, data_only=True)
    except Exception as exc:
        raise TabularError(f"not a readable .xlsx file ({exc.__class__.__name__})") from exc
    try:
        if sheet is not None and sheet not in wb.sheetnames:
            raise TabularError(f"sheet '{sheet}' not found; sheets: {wb.sheetnames}")
        ws = wb[sheet] if sheet else wb.worksheets[0]
        rows = [[_cell_text(v) for v in row] for row in ws.iter_rows(values_only=True)]
    finally:
        wb.close()
    while rows and not any(rows[-1]):
        rows.pop()
    width = max((max((i + 1 for i, v in enumerate(r) if v), default=0) for r in rows), default=0)
    buf = io.StringIO()
    w = csv.writer(buf, delimiter=delimiter, lineterminator="\r\n")
    for r in rows:
        w.writerow((r + [""] * width)[:width])
    return buf.getvalue()


def decode_text(data: bytes) -> str:
    for enc in ("utf-8-sig", "cp1252"):
        try:
            return data.decode(enc)
        except UnicodeDecodeError:
            continue
    return data.decode("latin-1")


def sniff_delimiter(text: str) -> str:
    sample = "\n".join(text.splitlines()[:20])
    try:
        return csv.Sniffer().sniff(sample, delimiters=",;\t|").delimiter
    except csv.Error:
        return ","


def _xlsx_cell(ws, v: str, header: bool):
    if not header and _DECIMAL.fullmatch(v):
        return float(v)
    cell = WriteOnlyCell(ws, value=ILLEGAL_CHARACTERS_RE.sub("", v))
    cell.data_type = "s"  # never a formula: '=...' from a CSV stays text
    return cell


def csv_to_xlsx(data: bytes, delimiter: str | None = None, sheet: str = "dados") -> bytes:
    text = decode_text(data)
    reader = csv.reader(io.StringIO(text, newline=""), delimiter=delimiter or sniff_delimiter(text))
    wb = Workbook(write_only=True)
    ws = wb.create_sheet(sheet[:31] or "dados")
    for i, row in enumerate(reader):
        ws.append([_xlsx_cell(ws, v, header=(i == 0)) for v in row])
    out = io.BytesIO()
    wb.save(out)
    return out.getvalue()
