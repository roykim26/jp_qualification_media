"""Aggregated registry of every registered official source URL.

Patrol reads this registry instead of the database so capture never needs a
database connection.  URLs come verbatim from the six per-qualification
registries and the capture-only evidence lists; nothing is added or rewritten
here.  ``STATISTICS_UNIFIED_SOURCES`` is a dimension mapping, not a URL list,
so it is intentionally not aggregated.
"""

from __future__ import annotations

import json
from dataclasses import asdict, dataclass
from urllib.parse import urlsplit

from collector.bookkeeping import BOOKKEEPING_SOURCES
from collector.business_law import BUSINESS_LAW_SOURCES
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
from collector.gyoseishoshi import GYoseishoshi_SOURCES
from collector.hisho import HISHO_SOURCES
from collector.hoikushi import HOIKUSHI_SOURCES
from collector.electrician_second import ELECTRICIAN_SECOND_SOURCES
from collector.health_supervisor_first import HEALTH_SUPERVISOR_FIRST_SOURCES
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
from collector.takken import TAKKEN_SOURCE
from collector.tsukanshi import TSUKANSHI_SOURCES


DEFAULT_MAX_BYTES = 5 * 1024 * 1024


@dataclass(frozen=True)
class RegisteredSource:
    source_id: str
    qualification: str
    canonical_url: str
    allowed_domain: str
    kind: str
    snapshot_dir: str
    capture_only: bool = False
    max_bytes: int = DEFAULT_MAX_BYTES


def build_registry() -> dict[str, RegisteredSource]:
    registry: dict[str, RegisteredSource] = {}

    def add(
        source_id: str,
        qualification: str,
        canonical_url: str,
        snapshot_dir: str,
        *,
        allowed_domain: str | None = None,
        capture_only: bool = False,
        max_bytes: int | None = None,
    ) -> None:
        if source_id in registry:
            if registry[source_id].canonical_url != canonical_url:
                raise ValueError(f"conflicting registration for {source_id}")
            return
        domain = allowed_domain or (urlsplit(canonical_url).hostname or "")
        path_lower = urlsplit(canonical_url).path.lower()
        kind = next(
            (ext for ext in ("pdf", "xlsx") if path_lower.endswith("." + ext)), "html"
        )
        registry[source_id] = RegisteredSource(
            source_id=source_id,
            qualification=qualification,
            canonical_url=canonical_url,
            allowed_domain=domain,
            kind=kind,
            snapshot_dir=snapshot_dir,
            capture_only=capture_only,
            max_bytes=max_bytes or DEFAULT_MAX_BYTES,
        )

    for source_id, source in FUNDAMENTAL_IT_SOURCES.items():
        add(source_id, "fundamental-it-engineer", source["canonical_url"], "fundamental-it", allowed_domain=source["allowed_domain"])
    for source_id, source in IT_PASSPORT_SOURCES.items():
        add(source_id, "it-passport", source["canonical_url"], "it-passport", allowed_domain=source["allowed_domain"])
    for source_id, source in GYoseishoshi_SOURCES.items():
        add(source_id, "gyoseishoshi", source["canonical_url"], "gyoseishoshi", allowed_domain=source["allowed_domain"])
    for source_id, source in KASHIKIN_SOURCES.items():
        add(source_id, "kashikin-shuninsha", source["canonical_url"], "kashikin", allowed_domain=source["allowed_domain"])
    for source_id, source in CHINTAI_SOURCES.items():
        add(source_id, "chintai-kanrishi", source["canonical_url"], "chintai", allowed_domain=source["allowed_domain"])
    for source_id, source in KANRI_SOURCES.items():
        add(source_id, "kanri-gyomu-shuninsha", source["canonical_url"], "kanri", allowed_domain=source["allowed_domain"])
    for source_id, source in MANSION_SOURCES.items():
        add(source_id, "mansion-kanrishi", source["canonical_url"], "mansion", allowed_domain=source["allowed_domain"])
    for source_id, source in KAIGO_SOURCES.items():
        add(source_id, "kaigo-fukushishi", source["canonical_url"], "kaigo", allowed_domain=source["allowed_domain"])
    for source_id, source in INFORMATION_SECURITY_SOURCES.items():
        add(source_id, "information-security-management", source["canonical_url"], "information-security", allowed_domain=source["allowed_domain"])
    for source_id, source in HISHO_SOURCES.items():
        add(source_id, "hisho-kentei", source["canonical_url"], "hisho", allowed_domain=source["allowed_domain"])
    for source_id, source in BUSINESS_LAW_SOURCES.items():
        add(source_id, "business-law-kentei", source["canonical_url"], "business-law", allowed_domain=source["allowed_domain"])
    for source_id, source in TSUKANSHI_SOURCES.items():
        add(source_id, "tsukanshi", source["canonical_url"], "tsukanshi", allowed_domain=source["allowed_domain"])
    for source_id, source in INFORMATION_SECURITY_SPECIALIST_SOURCES.items():
        add(source_id, "information-security-specialist", source["canonical_url"], "information-security-specialist", allowed_domain=source["allowed_domain"])
    for source_id, source in ELECTRICIAN_SECOND_SOURCES.items():
        add(source_id, "electrician-second", source["canonical_url"], "electrician-second", allowed_domain=source["allowed_domain"], max_bytes=source.get("max_bytes"))
    for source_id, source in HEALTH_SUPERVISOR_FIRST_SOURCES.items():
        add(source_id, "health-supervisor-first", source["canonical_url"], "health-supervisor-first", allowed_domain=source["allowed_domain"])
    for source_id, source in KIKENBUTSU_OTSU4_SOURCES.items():
        add(source_id, "kikenbutsu-otsu-4", source["canonical_url"], "kikenbutsu-otsu-4", allowed_domain=source["allowed_domain"])
    for source_id, source in DOBOKU_2_SOURCES.items():
        add(source_id, "doboku-2", source["canonical_url"], "doboku-2", allowed_domain=source["allowed_domain"])
    for source_id, source in KENCHIKU_2_SOURCES.items():
        add(source_id, "kenchiku-2", source["canonical_url"], "kenchiku-2", allowed_domain=source["allowed_domain"])
    for source_id, source in HOIKUSHI_SOURCES.items():
        add(source_id, "hoikushi", source["canonical_url"], "hoikushi", allowed_domain=source["allowed_domain"])
    for source_id, (url, _provider) in FP_SOURCES.items():
        add(source_id, "fp", url, "fp")
    for source_id, (url, _provider, _suffix) in FP_CAPTURE_ONLY.items():
        add(source_id, "fp", url, "fp", capture_only=True)
    for source_id, (url, _scope) in BOOKKEEPING_SOURCES.items():
        add(source_id, "bookkeeping", url, "bookkeeping")
    add(TAKKEN_SOURCE["id"], "takken", TAKKEN_SOURCE["canonical_url"], "takken", allowed_domain=TAKKEN_SOURCE["allowed_domain"])
    for source_id, url in TAKKEN_CAPTURE_ONLY.items():
        add(source_id, "takken", url, "takken", capture_only=True)
    for source_id, (url, _suffix) in TAKKEN_CAPTURE_DOCUMENTS.items():
        add(source_id, "takken", url, "takken", capture_only=True)
    return registry


def registry_json() -> dict[str, dict[str, object]]:
    return {source_id: asdict(source) for source_id, source in build_registry().items()}


if __name__ == "__main__":
    print(json.dumps(registry_json(), ensure_ascii=False, indent=2))