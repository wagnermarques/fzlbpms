"""Geocoding endpoints: the contract Camel uses (Task 8).

POST /gis/api/runs                 open a run (one uploaded file) -> run_id
POST /gis/api/geocode              one address (stored when run_id + ref are given)
POST /gis/api/geocode/batch        up to MAX_BATCH addresses, stored when run_id is given
POST /gis/api/runs/{run_id}/finish close the run
GET  /gis/api/runs/{run_id}        counts per provider/status/precision
GET  /gis/api/comparison           provider coverage + pair agreement (one run or all; Task 12)
"""
from __future__ import annotations

import threading
import uuid
from typing import Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.config import load_settings
from app.db import get_pool
from app.geocode import store
from app.geocode.compare import PROVIDER_ORDER
from app.geocode.service import Geocoder, RowOutcome, build_geocoder
from app.geocode.types import PRECISIONS

MAX_BATCH = 50
router = APIRouter(tags=["geocode"])

Mode = Literal["compare", "cascade"]
ProviderName = Literal["cnefe", "brasilapi", "nominatim"]
Precision = Literal[tuple(PRECISIONS)]  # type: ignore[valid-type]


class Address(BaseModel):
    """Input columns; all optional. Numbers are accepted and read as text."""
    model_config = ConfigDict(extra="ignore", coerce_numbers_to_str=True, str_strip_whitespace=True)

    endereco: str | None = Field(None, description="Free-text address, used when the parts are not split")
    logradouro: str | None = None
    numero: str | None = None
    complemento: str | None = None
    bairro: str | None = None
    municipio: str | None = None
    uf: str | None = None
    cep: str | None = None

    def fields(self) -> dict:
        return {k: v for k, v in self.model_dump(exclude={"ref"}).items() if v not in (None, "")}


class Options(BaseModel):
    mode: Mode = "compare"
    providers: list[ProviderName] | None = Field(None, description="Subset of providers; default all")
    min_precision: Precision = Field("logradouro", description="cascade: stop at this precision or better")
    include_raw: bool = Field(False, description="Include each provider's raw answer")


class GeocodeRequest(Options):
    address: Address
    run_id: uuid.UUID | None = None
    ref: int | None = Field(None, description="Row number in the source file; required with run_id")

    @model_validator(mode="after")
    def _ref_with_run(self):
        if self.run_id and self.ref is None:
            raise ValueError("ref is required when run_id is given")
        return self


class BatchRow(Address):
    ref: int = Field(..., description="Row number in the source file (unique within the run)")


class BatchRequest(Options):
    run_id: uuid.UUID | None = None
    rows: list[BatchRow] = Field(..., min_length=1, max_length=MAX_BATCH)

    @model_validator(mode="after")
    def _unique_refs(self):
        refs = [r.ref for r in self.rows]
        if len(refs) != len(set(refs)):
            raise ValueError("ref values must be unique within a batch")
        return self


class RunRequest(BaseModel):
    source_name: str | None = Field(None, max_length=500)
    mode: Mode = "compare"
    row_count: int | None = Field(None, ge=0)


# --- wiring (replaced in tests) ----------------------------------------------------
_lock = threading.Lock()
_geocoder: Geocoder | None = None


def get_geocoder() -> Geocoder:
    global _geocoder
    with _lock:
        if _geocoder is None:
            _geocoder = build_geocoder(load_settings(), get_pool())
        return _geocoder


def get_store_pool():
    return get_pool()


def _check_run(run_id: uuid.UUID | None) -> None:
    if run_id and not store.run_exists(get_store_pool(), run_id):
        raise HTTPException(404, f"run {run_id} not found")


def _save(run_id: uuid.UUID | None, outcomes: list[RowOutcome]) -> None:
    if not run_id:
        return
    pool = get_store_pool()
    for o in outcomes:
        store.save_results(pool, run_id, o.ref, o.fields, o.addr.address_key, list(o.results.values()))


def _opts(req: Options) -> dict:
    return {"mode": req.mode, "providers": req.providers, "min_precision": req.min_precision}


# --- routes ---------------------------------------------------------------------------
@router.post("/runs", status_code=201)
def create_run(req: RunRequest) -> dict:
    run_id = store.create_run(get_store_pool(), req.source_name, req.mode, req.row_count)
    return {"run_id": str(run_id)}


@router.post("/runs/{run_id}/finish")
def finish_run(run_id: uuid.UUID) -> dict:
    _check_run(run_id)
    store.finish_run(get_store_pool(), run_id)
    return store.run_summary(get_store_pool(), run_id)


@router.get("/runs/{run_id}")
def get_run(run_id: uuid.UUID) -> dict:
    summary = store.run_summary(get_store_pool(), run_id)
    if not summary:
        raise HTTPException(404, f"run {run_id} not found")
    return summary


@router.get("/comparison")
def get_comparison(run_id: uuid.UUID | None = None, rows: bool = False) -> dict:
    """Coverage per provider and distance between providers, for `run_id` or every run.
    `rows=true` (with run_id) adds the per-row comparison, without the input address."""
    if run_id:
        _check_run(run_id)
    elif rows:
        raise HTTPException(400, "rows=true needs run_id")
    return store.comparison(get_store_pool(), run_id, rows)


@router.post("/geocode")
def geocode_one(req: GeocodeRequest) -> dict:
    _check_run(req.run_id)
    outcome = get_geocoder().geocode_row(req.address.fields(), ref=req.ref, **_opts(req))
    _save(req.run_id, [outcome])
    return {"run_id": str(req.run_id) if req.run_id else None, "mode": req.mode,
            **outcome.as_dict(req.include_raw)}


@router.post("/geocode/batch")
def geocode_batch(req: BatchRequest) -> dict:
    _check_run(req.run_id)
    rows = [(r.ref, r.fields()) for r in req.rows]
    outcomes = get_geocoder().geocode_rows(rows, **_opts(req))
    _save(req.run_id, outcomes)
    return {
        "run_id": str(req.run_id) if req.run_id else None,
        "mode": req.mode,
        "providers": [p for p in PROVIDER_ORDER if not req.providers or p in req.providers],
        "count": len(outcomes),
        "rows": [o.as_dict(req.include_raw) for o in outcomes],
    }
