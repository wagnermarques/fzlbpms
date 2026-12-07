"""xlsx <-> CSV endpoints (§1.5 #6). The file is the raw request body, which is
simpler to send from Camel than multipart:

POST /gis/api/tabular/xlsx-to-csv?sheet=&delimiter=,   body: .xlsx  -> text/csv (UTF-8)
POST /gis/api/tabular/csv-to-xlsx?delimiter=           body: CSV    -> .xlsx
"""
from __future__ import annotations

from typing import Literal

from fastapi import APIRouter, HTTPException, Query, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import Response

from app import tabular

router = APIRouter(prefix="/tabular", tags=["tabular"])
XLSX_MEDIA = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
Delimiter = Literal[",", ";", "\t", "|"]


async def _body(request: Request) -> bytes:
    declared = request.headers.get("content-length")
    if declared and declared.isdigit() and int(declared) > tabular.MAX_BYTES:
        raise HTTPException(413, f"file larger than {tabular.MAX_BYTES} bytes")
    data = bytearray()
    async for chunk in request.stream():
        data += chunk
        if len(data) > tabular.MAX_BYTES:
            raise HTTPException(413, f"file larger than {tabular.MAX_BYTES} bytes")
    if not data:
        raise HTTPException(400, "empty body: send the file as the request body")
    return bytes(data)


@router.post("/xlsx-to-csv", response_class=Response,
             responses={200: {"content": {"text/csv": {}}}})
async def xlsx_to_csv(request: Request, sheet: str | None = Query(None),
                      delimiter: Delimiter = Query(",")) -> Response:
    data = await _body(request)
    try:
        text = await run_in_threadpool(tabular.xlsx_to_csv, data, sheet, delimiter)
    except tabular.TabularError as exc:
        raise HTTPException(422, str(exc)) from exc
    return Response(text.encode("utf-8"), media_type="text/csv; charset=utf-8")


@router.post("/csv-to-xlsx", response_class=Response,
             responses={200: {"content": {XLSX_MEDIA: {}}}})
async def csv_to_xlsx(request: Request, delimiter: Delimiter | None = Query(None)) -> Response:
    data = await _body(request)
    out = await run_in_threadpool(tabular.csv_to_xlsx, data, delimiter)
    return Response(out, media_type=XLSX_MEDIA)
