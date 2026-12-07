from app import smoke
from app.geocode.normalize import normalize


def test_sample_file_matches_expectations():
    rows = smoke.read_rows(smoke.SAMPLE)
    batch = smoke.to_batch_rows(rows)
    assert [r["ref"] for r in batch] == sorted(smoke.EXPECT)  # one expectation per row, unique ids
    assert all(len(b) <= 50 for b in [batch])                 # fits one API batch


def test_sample_rows_normalize_as_designed():
    by_ref = {r["ref"]: r for r in smoke.to_batch_rows(smoke.read_rows(smoke.SAMPLE))}
    assert normalize(by_ref[1]).cep == "04551060" and normalize(by_ref[1]).numero == 418
    assert normalize(by_ref[7]).cep == "04551060" and not normalize(by_ref[7]).nome  # ViaCEP must fill
    assert normalize(by_ref[8]).sem_numero
    assert not normalize(by_ref[12]).usable
