import json
from urllib.parse import urlsplit

from collector.bookkeeping import BOOKKEEPING_SOURCES
from collector.capture_fp import DIRECTLY_CITED_CAPTURE_SOURCES as FP_CAPTURE_ONLY
from collector.capture_takken import (
    DIRECTLY_CITED_CAPTURE_DOCUMENTS as TAKKEN_CAPTURE_DOCUMENTS,
)
from collector.capture_takken import (
    DIRECTLY_CITED_CAPTURE_SOURCES as TAKKEN_CAPTURE_ONLY,
)
from collector.chintai import CHINTAI_SOURCES
from collector.doboku_2 import DOBOKU_2_SOURCES
from collector.fp import FP_SOURCES
from collector.fundamental_it import FUNDAMENTAL_IT_SOURCES
from collector.business_law import BUSINESS_LAW_SOURCES
from collector.gyoseishoshi import GYoseishoshi_SOURCES
from collector.hisho import HISHO_SOURCES
from collector.electrician_second import ELECTRICIAN_SECOND_SOURCES
from collector.health_supervisor_first import HEALTH_SUPERVISOR_FIRST_SOURCES
from collector.hoikushi import HOIKUSHI_SOURCES
from collector.information_security import INFORMATION_SECURITY_SOURCES
from collector.information_security_specialist import (
    INFORMATION_SECURITY_SPECIALIST_SOURCES,
)
from collector.it_passport import IT_PASSPORT_SOURCES
from collector.kaigo import KAIGO_SOURCES
from collector.kanri import KANRI_SOURCES
from collector.kashikin import KASHIKIN_SOURCES
from collector.kenchiku_2 import KENCHIKU_2_SOURCES
from collector.kikenbutsu_otsu4 import KIKENBUTSU_OTSU4_SOURCES
from collector.mansion import MANSION_SOURCES
from collector.source_registry import build_registry, registry_json
from collector.takken import TAKKEN_SOURCE
from collector.tsukanshi import TSUKANSHI_SOURCES


def test_registry_covers_every_registered_url_source():
    expected = (
        set(FUNDAMENTAL_IT_SOURCES)
        | set(IT_PASSPORT_SOURCES)
        | set(GYoseishoshi_SOURCES)
        | set(KASHIKIN_SOURCES)
        | set(CHINTAI_SOURCES)
        | set(KANRI_SOURCES)
        | set(MANSION_SOURCES)
        | set(KAIGO_SOURCES)
        | set(INFORMATION_SECURITY_SOURCES)
        | set(HISHO_SOURCES)
        | set(BUSINESS_LAW_SOURCES)
        | set(TSUKANSHI_SOURCES)
        | set(INFORMATION_SECURITY_SPECIALIST_SOURCES)
        | set(ELECTRICIAN_SECOND_SOURCES)
        | set(HEALTH_SUPERVISOR_FIRST_SOURCES)
        | set(KIKENBUTSU_OTSU4_SOURCES)
        | set(DOBOKU_2_SOURCES)
        | set(KENCHIKU_2_SOURCES)
        | set(HOIKUSHI_SOURCES)
        | set(FP_SOURCES)
        | set(FP_CAPTURE_ONLY)
        | set(BOOKKEEPING_SOURCES)
        | {TAKKEN_SOURCE["id"]}
        | set(TAKKEN_CAPTURE_ONLY)
        | set(TAKKEN_CAPTURE_DOCUMENTS)
    )
    assert set(build_registry()) == expected


def test_registry_urls_are_https_and_domains_match():
    for source in build_registry().values():
        parsed = urlsplit(source.canonical_url)
        assert parsed.scheme == "https"
        assert source.allowed_domain == parsed.hostname


def test_registry_marks_pdf_sources_and_capture_only_evidence():
    registry = build_registry()
    assert registry["capture-only:fp:jafp-2-3-application-outline-pdf"].kind == "pdf"
    assert registry["capture-only:fp:jafp-2-3-application-outline-pdf"].capture_only is True
    assert registry["capture-only:takken:2026-internet-application-guide"].kind == "pdf"
    assert registry["source:fundamental-it:exam"].kind == "html"
    assert registry["source:fundamental-it:exam"].capture_only is False
    assert registry["source:fundamental-it:exam"].snapshot_dir == "fundamental-it"
    assert registry["source:fundamental-it:statistics-fe-suiihyo"].kind == "xlsx"
    assert registry["source:fundamental-it:youkou-pdf"].kind == "pdf"


def test_registry_is_stable_and_json_serializable():
    assert build_registry() == build_registry()
    payload = registry_json()
    assert json.loads(json.dumps(payload, ensure_ascii=False)) == payload