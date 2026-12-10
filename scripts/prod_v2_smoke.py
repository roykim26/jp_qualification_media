#!/usr/bin/env python3
"""Read-only production smoke test for the V2 launch.

What it records (T04/T05/T10):

  * `/version`: build SHA, raw `UI_V2_PAGE`, and the resolved V2 mode per page;
  * `/`, `/shikaku/`, `/compare/`, `/pass-rate/`, `/shikaku/hoikushi/` and all
    22 qualification detail pages: status, final URL, cache-control / age /
    etag / x-robots-tag, V2 HTML marker, qualification count, canonical;
  * cache inconsistency detection: a second request is compared with the first,
    and a `?__cachebust=<ms>` request is issued when age/ETag/marker/count
    disagree, so a stale CDN copy is separated from an origin problem;
  * optional browser checks (one H1, no console/page errors, 390/320 overflow,
    internal links) when Playwright is available; use `--http-only` to skip.

Writes JSON/Markdown under output/ui-prototype-2026-12/acceptance/.
Never writes to the site and never changes UI_V2_PAGE.
"""

from __future__ import annotations

import argparse
import concurrent.futures
import http.client
import json
import re
import ssl
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from urllib.parse import urljoin, urlparse

ROOT = Path(__file__).resolve().parents[1]
OUT_DIR = ROOT / "output" / "ui-prototype-2026-12" / "acceptance"
DEFAULT_BASE = "https://shikakucheck.com"

# The 22 published slugs, mirrored from packages/schema/src/qualification-manifest.ts.
DETAIL_SLUGS = [
    "takken",
    "gyoseishoshi",
    "it-passport",
    "fundamental-it-engineer",
    "bookkeeping",
    "fp",
    "kashikin-shuninsha",
    "chintai-kanrishi",
    "kanri-gyomu-shuninsha",
    "mansion-kanrishi",
    "kaigo-fukushishi",
    "information-security-management",
    "hisho-kentei",
    "business-law-kentei",
    "tsukanshi",
    "information-security-specialist",
    "electrician-second",
    "health-supervisor-first",
    "kikenbutsu-otsu-4",
    "doboku-2",
    "kenchiku-2",
    "hoikushi",
]

# `/shikaku/hoikushi/` is called out separately because the audit uses it as
# the date-semantics sample; do not probe it twice through the detail loop.
DETAIL_PROBE_ROUTES = [
    f"/shikaku/{slug}/" for slug in DETAIL_SLUGS if slug != "hoikushi"
]
PROBE_ROUTES = [
    "/",
    "/shikaku/",
    "/compare/",
    "/pass-rate/",
    "/shikaku/hoikushi/",
    *DETAIL_PROBE_ROUTES,
]

V2_ROUTES = [
    "/",
    "/schedule/",
    "/compare/",
    "/pass-rate/",
    "/shikaku/",
    "/shikaku/takken/",
    "/shikaku/takken/application/",
    "/shikaku/takken/2026/",
    "/compare/takken-vs-gyoseishoshi/",
    "/guide/",
    "/guide/official-information-check/",
    "/about/sources/",
    "/updates/",
]
LEGACY_ROUTES: list[str] = []
EXPECTED = {
    "/guide/": {"cards": ("guideCards", 4)},
    "/about/sources/": {"cards": ("toc", 3)},
    "/updates/": {"cards": ("updateItems", 11)},
    "/shikaku/": {"cards": ("qualRows", 22)},
}

CANONICAL_PATTERNS = [
    re.compile(r'<link[^>]+rel=["\']canonical["\'][^>]*href=["\']([^"\']+)["\']', re.I),
    re.compile(r'<link[^>]+href=["\']([^"\']+)["\'][^>]*rel=["\']canonical["\']', re.I),
]
DETAIL_LINK_RE = re.compile(r'href="/shikaku/([a-z0-9-]+)/"')
USER_AGENT = "jpqm-v2-smoke/2.0"


def now_iso() -> str:
    return datetime.now(timezone.utc).astimezone().isoformat(timespec="seconds")


# ---------------------------------------------------------------- HTTP probes
def http_get(url: str, timeout: float = 20.0, max_redirects: int = 5) -> dict[str, Any]:
    """GET a URL, follow redirects, and return status/headers/body."""
    current = url
    for _ in range(max_redirects + 1):
        parsed = urlparse(current)
        if parsed.scheme not in ("http", "https"):
            raise ValueError(f"unsupported scheme: {current}")
        path = parsed.path or "/"
        if parsed.query:
            path += "?" + parsed.query
        headers = {"User-Agent": USER_AGENT, "Accept": "text/html,application/json;q=0.9,*/*;q=0.8"}
        if parsed.scheme == "https":
            conn = http.client.HTTPSConnection(
                parsed.netloc, timeout=timeout, context=ssl.create_default_context()
            )
        else:
            conn = http.client.HTTPConnection(parsed.netloc, timeout=timeout)
        try:
            conn.request("GET", path, headers=headers)
            response = conn.getresponse()
            body = response.read()
            response_headers = {k.lower(): v for k, v in response.getheaders()}
        finally:
            conn.close()
        location = response_headers.get("location", "")
        if response.status in (301, 302, 303, 307, 308) and location:
            current = urljoin(current, location)
            continue
        return {
            "status": response.status,
            "finalUrl": current,
            "headers": response_headers,
            "body": body.decode("utf-8", "replace"),
        }
    raise ValueError(f"too many redirects: {url}")


def parse_canonical(html: str) -> str:
    for pattern in CANONICAL_PATTERNS:
        match = pattern.search(html)
        if match:
            return match.group(1)
    return ""


def html_marker(html: str) -> str:
    return "v2" if ('class="v2-topline"' in html or "--v2-paper" in html) else "legacy"


def parse_age(value: str) -> int | None:
    try:
        return int(value.strip())
    except (TypeError, ValueError):
        return None


def with_cache_bust(route: str) -> str:
    separator = "&" if "?" in route else "?"
    return f"{route}{separator}__cachebust={int(time.time() * 1000)}"


def probe_once(route: str, base: str) -> dict[str, Any]:
    url = urljoin(base, route)
    started = time.perf_counter()
    try:
        result = http_get(url)
    except Exception as exc:  # noqa: BLE001 - report, don't crash the run
        return {
            "route": route,
            "url": url,
            "finalUrl": url,
            "status": None,
            "error": str(exc)[:300],
            "elapsedMs": round((time.perf_counter() - started) * 1000),
        }
    headers = result["headers"]
    html = result["body"]
    detail_links = sorted(set(DETAIL_LINK_RE.findall(html)))
    return {
        "route": route,
        "url": url,
        "finalUrl": result["finalUrl"],
        "status": result["status"],
        "contentType": headers.get("content-type", ""),
        "cacheControl": headers.get("cache-control", ""),
        "age": headers.get("age", ""),
        "etag": headers.get("etag", ""),
        "xRobotsTag": headers.get("x-robots-tag", ""),
        "lastModified": headers.get("last-modified", ""),
        "htmlMarker": html_marker(html),
        "hasPrototypeNote": "v2-proto-note" in html,
        # Count only actual table rows; the inline search script also mentions
        # the attribute twice, which inflated a naive string count to 24.
        "qualificationCount": len(re.findall(r"<tr[^>]*\bdata-qual-row\b", html)),
        "detailLinkCount": len(detail_links),
        "canonical": parse_canonical(html),
        "elapsedMs": round((time.perf_counter() - started) * 1000),
    }


CACHE_CONSISTENCY_KEYS = ("status", "finalUrl", "canonical", "htmlMarker", "qualificationCount")


def probe_route(route: str, base: str) -> dict[str, Any]:
    """First/second request comparison plus a cache-busting retest when they differ."""
    first = probe_once(route, base)
    second = probe_once(route, base)
    reasons: list[str] = []
    for key in CACHE_CONSISTENCY_KEYS:
        if first.get(key) != second.get(key):
            reasons.append(f"{key}: {first.get(key)!r} != {second.get(key)!r}")
    age = parse_age(first.get("age", ""))
    if age is not None and age > 0:
        reasons.append(f"age={age}")
    # A directory that claims fewer than 22 qualifications is the exact
    # "old 6-qualification cache" symptom from the audit.
    if route == "/shikaku/" and first.get("qualificationCount") not in (0, 22):
        reasons.append(
            f"qualificationCount={first.get('qualificationCount')} != 22"
        )

    cache_bust: dict[str, Any] | None = None
    if reasons:
        busted = probe_once(with_cache_bust(route), base)
        busted["route"] = route
        busted["cacheBustParam"] = True
        cache_bust = busted
    return {
        "first": first,
        "second": second,
        "cacheBust": cache_bust,
        "cacheInconsistent": bool(reasons),
        "cacheInconsistencyReasons": reasons,
    }


def run_http_probes(base: str, workers: int = 6) -> list[dict[str, Any]]:
    with concurrent.futures.ThreadPoolExecutor(max_workers=max(1, workers)) as pool:
        return list(pool.map(lambda route: probe_route(route, base), PROBE_ROUTES))


def read_version(base: str) -> dict[str, Any]:
    url = urljoin(base, "/version")
    try:
        result = http_get(url)
    except Exception as exc:  # noqa: BLE001
        return {"url": url, "status": None, "error": str(exc)[:300], "json": None}
    payload: Any = None
    try:
        payload = json.loads(result["body"])
    except json.JSONDecodeError:
        payload = None
    return {
        "url": url,
        "status": result["status"],
        "contentType": result["headers"].get("content-type", ""),
        "cacheControl": result["headers"].get("cache-control", ""),
        "buildShaHeader": result["headers"].get("x-build-sha", ""),
        "json": payload,
    }


def http_failures(probes: list[dict[str, Any]], version: dict[str, Any]) -> list[str]:
    failures: list[str] = []
    if version.get("status") != 200:
        failures.append(f"/version: status={version.get('status')} (build SHA cannot be recorded)")
    elif not isinstance(version.get("json"), dict):
        failures.append("/version: response was not a JSON object")
    for record in probes:
        first = record["first"]
        route = first["route"]
        if first.get("status") != 200:
            failures.append(f"{route}: status={first.get('status')} {first.get('error', '')}".strip())
            continue
        if not first.get("htmlMarker") == "v2":
            failures.append(f"{route}: HTML marker={first.get('htmlMarker')!r}, expected V2")
        if not first.get("canonical"):
            failures.append(f"{route}: missing canonical")
        if route == "/shikaku/" and first.get("qualificationCount") != 22:
            origin_count = None
            busted = record.get("cacheBust")
            if busted:
                origin_count = busted.get("qualificationCount")
            failures.append(
                f"/shikaku/: {first.get('qualificationCount')} qualification rows, expected 22"
                + (f"; cache-busted origin returned {origin_count}" if busted else "")
            )
    return failures


# --------------------------------------------------------------- browser side
def launch_browser(playwright):
    try:
        return playwright.chromium.launch(channel="chrome", headless=True)
    except Exception:
        return playwright.chromium.launch(headless=True)


def collect_dom(page) -> dict[str, Any]:
    return page.evaluate(
        """() => {
          const nav = performance.getEntriesByType('navigation')[0] || {};
          const canonical = document.querySelector('link[rel="canonical"]');
          const marker = getComputedStyle(document.documentElement)
            .getPropertyValue('--v2-paper').trim();
          const rawLinks = [...document.querySelectorAll('a[href]')].map(a => a.href);
          return {
            title: document.title,
            canonical: canonical ? canonical.href : '',
            h1: document.querySelectorAll('h1').length,
            marker,
            sw: document.documentElement.scrollWidth,
            iw: window.innerWidth,
            ttfbMs: Math.round(nav.responseStart || 0),
            domMs: Math.round(nav.domContentLoadedEventEnd || 0),
            loadMs: Math.round(nav.loadEventEnd || 0),
            guideCards: document.querySelectorAll('.v2-guide-card').length,
            updateItems: document.querySelectorAll('.v2-update-item').length,
            qualRows: document.querySelectorAll('[data-qual-row]').length,
            toc: document.querySelectorAll('.v2-toc a').length,
            details: document.querySelectorAll('.v2-update-item details').length,
            links: rawLinks,
          };
        }"""
    )


def visit(page, base: str, route: str) -> dict[str, Any]:
    url = urljoin(base, route)
    errors: list[str] = []
    page_errors: list[str] = []
    failed_responses: list[dict[str, Any]] = []

    def on_console(msg):
        # The browser emits a generic "Failed to load resource" message without
        # the URL; response status tracking below is the precise signal.
        if msg.type == "error" and "Failed to load resource" not in msg.text:
            errors.append(msg.text[:300])

    def on_response(response):
        if response.status >= 400:
            failed_responses.append({"status": response.status, "url": response.url})

    page.on("console", on_console)
    page.on("pageerror", lambda exc: page_errors.append(str(exc)[:300]))
    page.on("response", on_response)
    started = time.perf_counter()
    response = None
    try:
        response = page.goto(url, wait_until="domcontentloaded", timeout=30000)
        page.wait_for_timeout(150)
        dom = collect_dom(page)
    except Exception as exc:  # noqa: BLE001 - report, don't crash the run
        return {
            "route": route,
            "url": url,
            "ok": False,
            "status": None,
            "error": str(exc)[:500],
            "consoleErrors": errors,
            "pageErrors": page_errors,
            "failedResponses": failed_responses,
            "elapsedMs": round((time.perf_counter() - started) * 1000),
        }
    finally:
        page.remove_listener("console", on_console)
        page.remove_listener("response", on_response)

    dom["route"] = route
    dom["url"] = url
    dom["status"] = response.status if response else None
    dom["consoleErrors"] = errors
    dom["pageErrors"] = page_errors
    dom["failedResponses"] = failed_responses
    dom["elapsedMs"] = round((time.perf_counter() - started) * 1000)
    return dom


def check_common(result: dict[str, Any], expect_v2: bool, base: str) -> list[str]:
    fails: list[str] = []
    if result.get("status") != 200:
        fails.append(f"status={result.get('status')}")
    if result.get("error"):
        fails.append(f"navigation error: {result['error']}")
    if result.get("h1") != 1:
        fails.append(f"h1={result.get('h1')}")
    canonical = result.get("canonical", "")
    if not canonical.startswith(base):
        fails.append(f"canonical={canonical!r}")
    marker = result.get("marker", "")
    if expect_v2 and not marker:
        fails.append("missing --v2-paper marker")
    if not expect_v2 and marker:
        fails.append("unexpected V2 marker on legacy route")
    if result.get("consoleErrors"):
        fails.append(f"console errors: {result['consoleErrors']}")
    if result.get("pageErrors"):
        fails.append(f"page errors: {result['pageErrors']}")
    bad_responses = [
        item
        for item in result.get("failedResponses", [])
        if "/favicon.ico" not in item.get("url", "")
    ]
    if bad_responses:
        fails.append(
            "failed resources: "
            + ", ".join(f"{item['status']} {item['url']}" for item in bad_responses)
        )
    return fails


def check_expected_cards(route: str, result: dict[str, Any]) -> list[str]:
    expected = EXPECTED.get(route)
    if not expected:
        return []
    key, want = expected["cards"]
    got = result.get(key)
    if got != want:
        return [f"{key}={got}, expected {want}"]
    return []


def check_mobile(route: str, base: str, browser) -> list[dict[str, Any]]:
    checks: list[dict[str, Any]] = []
    for width in (390, 320):
        context = browser.new_context(viewport={"width": width, "height": 900}, locale="ja-JP")
        page = context.new_page()
        result = visit(page, base, route)
        fails = []
        if result.get("status") != 200:
            fails.append(f"status={result.get('status')}")
        if result.get("sw", 0) > result.get("iw", 0):
            fails.append(f"overflow: scrollWidth={result.get('sw')} > innerWidth={result.get('iw')}")
        if result.get("h1") != 1:
            fails.append(f"h1={result.get('h1')}")
        if result.get("pageErrors"):
            fails.append(f"page errors: {result['pageErrors']}")
        checks.append(
            {
                "route": route,
                "width": width,
                "status": result.get("status"),
                "sw": result.get("sw"),
                "iw": result.get("iw"),
                "h1": result.get("h1"),
                "ttfbMs": result.get("ttfbMs"),
                "ok": not fails,
                "fails": fails,
            }
        )
        context.close()
    return checks


def check_link(url: str) -> dict[str, Any]:
    parsed = urlparse(url)
    if parsed.scheme not in ("http", "https"):
        return {"url": url, "status": None, "skipped": "non-http"}
    if parsed.path.endswith(".ics"):
        return {"url": url, "status": None, "skipped": "calendar-feed"}
    try:
        result = http_get(url, timeout=12.0)
        return {"url": url, "status": result["status"], "finalUrl": result["finalUrl"]}
    except Exception as exc:  # noqa: BLE001
        return {"url": url, "status": None, "error": str(exc)[:300]}


def link_checks(results: list[dict[str, Any]], base: str) -> list[dict[str, Any]]:
    host = urlparse(base).netloc
    urls: set[str] = set()
    for item in results:
        for raw in item.get("links", []):
            parsed = urlparse(raw)
            if parsed.netloc != host:
                continue
            clean = parsed._replace(fragment="").geturl()
            if clean and clean not in urls:
                urls.add(clean)
    bad: list[dict[str, Any]] = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
        for outcome in pool.map(check_link, sorted(urls)):
            status = outcome.get("status")
            if status is not None and (status >= 400 or status == 0):
                bad.append(outcome)
    return bad


# ------------------------------------------------------------------- reporting
def write_report(payload: dict[str, Any]) -> tuple[Path, Path, Path]:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
    json_path = OUT_DIR / f"prod-smoke-{stamp}.json"
    latest_json = OUT_DIR / "prod-smoke-latest.json"
    latest_md = OUT_DIR / "prod-smoke-latest.md"
    text = json.dumps(payload, ensure_ascii=False, indent=2)
    json_path.write_text(text + "\n", encoding="utf-8")
    latest_json.write_text(text + "\n", encoding="utf-8")

    version = payload["version"]
    lines = [
        "# Production V2 smoke",
        "",
        f"- time: {payload['generatedAt']}",
        f"- base: {payload['base']}",
        f"- result: {'PASS' if payload['ok'] else 'FAIL'}",
        f"- checks: {payload['passed']}/{payload['checks']}",
        f"- build SHA (/version): {payload.get('buildSha') or 'unavailable'}",
        f"- UI_V2_PAGE (/version): {payload.get('uiV2Page') or 'unavailable'}",
        "",
        "## /version",
        "",
        f"- status: {version.get('status')}",
        f"- cache-control: {version.get('cacheControl', '')}",
        f"- x-build-sha: {version.get('buildShaHeader', '')}",
        f"- body: `{json.dumps(version.get('json'), ensure_ascii=False) if version.get('json') is not None else version.get('error', '')}`",
        "",
        "## HTTP probes (headers, canonical, marker, qualification count)",
        "",
        "| route | status | final URL | cache-control | age | etag | x-robots-tag | marker | qual rows | canonical | cache | result |",
        "|---|---:|---|---|---|---|---|---|---:|---|---|---|",
    ]
    for record in payload["httpProbes"]:
        item = record["first"]
        cache = "bust" if record["cacheInconsistent"] else "ok"
        lines.append(
            f"| `{item['route']}` | {item.get('status')} | {item.get('finalUrl', '')} | "
            f"`{item.get('cacheControl', '')}` | {item.get('age', '')} | {item.get('etag', '')} | "
            f"{item.get('xRobotsTag', '')} | {item.get('htmlMarker', '')} | "
            f"{item.get('qualificationCount', '')} | {item.get('canonical', '')} | {cache} | "
            f"{'PASS' if item.get('ok', True) else 'FAIL'} |"
        )
    inconsistent = [r for r in payload["httpProbes"] if r["cacheInconsistent"]]
    if inconsistent:
        lines.extend(
            [
                "",
                "## Cache inconsistency / cache-busting retest",
                "",
                "| route | reasons | busted status | busted etag | busted marker | busted qual rows | busted canonical |",
                "|---|---|---:|---|---|---:|---|",
            ]
        )
        for record in inconsistent:
            busted = record.get("cacheBust") or {}
            lines.append(
                f"| `{record['first']['route']}` | {'; '.join(record['cacheInconsistencyReasons'])} | "
                f"{busted.get('status')} | {busted.get('etag', '')} | {busted.get('htmlMarker', '')} | "
                f"{busted.get('qualificationCount', '')} | {busted.get('canonical', '')} |"
            )

    if payload["pages"]:
        lines.extend(
            [
                "",
                "## Browser page checks",
                "",
                "| route | status | v2 | h1 | sw/iw | ttfb ms | result |",
                "|---|---:|---:|---:|---:|---:|---|",
            ]
        )
        for item in payload["pages"]:
            lines.append(
                f"| `{item['route']}` | {item.get('status')} | "
                f"{'yes' if item.get('marker') else 'no'} | {item.get('h1')} | "
                f"{item.get('sw')}/{item.get('iw')} | {item.get('ttfbMs')} | "
                f"{'PASS' if item.get('ok') else 'FAIL'} |"
            )
    if payload["mobile"]:
        lines.extend(
            ["", "## Mobile 390/320", "", "| route | width | sw/iw | result |", "|---|---:|---:|---|"]
        )
        for item in payload["mobile"]:
            lines.append(
                f"| `{item['route']}` | {item['width']} | {item['sw']}/{item['iw']} | "
                f"{'PASS' if item['ok'] else 'FAIL'} |"
            )
    if payload["badLinks"]:
        lines.extend(["", "## Bad internal links", ""])
        for bad in payload["badLinks"]:
            lines.append(f"- `{bad['url']}` — {bad.get('status')} {bad.get('error', '')}")
    if payload["failures"]:
        lines.extend(["", "## Failures", ""])
        for failure in payload["failures"]:
            lines.append(f"- {failure}")
    latest_md.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return json_path, latest_json, latest_md


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--base", default=DEFAULT_BASE)
    parser.add_argument("--skip-links", action="store_true")
    parser.add_argument("--skip-mobile", action="store_true")
    parser.add_argument("--http-only", action="store_true", help="skip Playwright/browser checks")
    parser.add_argument("--workers", type=int, default=6)
    args = parser.parse_args()
    base = args.base.rstrip("/") + "/"

    version = read_version(base)
    http_probes = run_http_probes(base, args.workers)
    failures = http_failures(http_probes, version)

    pages: list[dict[str, Any]] = []
    mobile: list[dict[str, Any]] = []
    bad_links: list[dict[str, Any]] = []

    if not args.http_only:
        try:
            from playwright.sync_api import sync_playwright
        except Exception as exc:  # noqa: BLE001
            failures.append(
                f"browser checks skipped: Playwright unavailable ({str(exc)[:200]}); rerun with --http-only for HTTP evidence"
            )
        else:
            with sync_playwright() as p:
                browser = launch_browser(p)
                for route in V2_ROUTES + LEGACY_ROUTES:
                    expect_v2 = route in V2_ROUTES
                    context = browser.new_context(
                        viewport={"width": 1440, "height": 900}, locale="ja-JP"
                    )
                    page = context.new_page()
                    result = visit(page, base, route)
                    context.close()
                    fails = check_common(result, expect_v2, base)
                    fails += check_expected_cards(route, result)
                    result["ok"] = not fails
                    result["fails"] = fails
                    if not result["ok"]:
                        failures.extend([f"{route}: {f}" for f in fails])
                    pages.append(result)

                if not args.skip_mobile:
                    for route in V2_ROUTES:
                        mobile.extend(check_mobile(route, base, browser))
                browser.close()

            for item in mobile:
                if not item["ok"]:
                    failures.extend(
                        [f"{item['route']} @{item['width']}: {f}" for f in item["fails"]]
                    )

            if not args.skip_links:
                bad_links = link_checks([x for x in pages if x["route"] in V2_ROUTES], base)
                failures.extend(
                    [f"bad link: {x['url']} ({x.get('status')})" for x in bad_links[:20]]
                )

    # Add the HTTP-side pass/fail to each probe so the Markdown table is honest.
    for record in http_probes:
        route = record["first"]["route"]
        record["first"]["ok"] = not any(f.startswith(f"{route}:") for f in failures)

    checks = len(http_probes) + 1 + len(pages) + len(mobile) + (1 if not args.skip_links and pages else 0)
    passed = max(0, checks - len(failures))
    build_sha = ""
    ui_v2_page = ""
    if isinstance(version.get("json"), dict):
        build_sha = str(version["json"].get("buildSha") or "")
        ui_v2_page = str(version["json"].get("uiV2Page") or "")

    payload = {
        "generatedAt": now_iso(),
        "base": base,
        "ok": not failures,
        "checks": checks,
        "passed": passed,
        "buildSha": build_sha,
        "uiV2Page": ui_v2_page,
        "version": version,
        "httpProbes": http_probes,
        "pages": pages,
        "mobile": mobile,
        "badLinks": bad_links,
        "failures": failures,
    }
    json_path, _, md_path = write_report(payload)

    print(f"[/version] status={version.get('status')} sha={build_sha or 'unavailable'} uiV2Page={ui_v2_page or 'unavailable'}")
    for record in http_probes:
        item = record["first"]
        mark = "PASS" if item.get("ok") else "FAIL"
        cache = "BUST" if record["cacheInconsistent"] else "ok"
        print(
            f"[{mark}] {item['route']} status={item.get('status')} "
            f"marker={item.get('htmlMarker')} qual={item.get('qualificationCount')} "
            f"age={item.get('age', '')} cache={cache} canonical={item.get('canonical', '')}"
        )
    for item in pages:
        mark = "PASS" if item["ok"] else "FAIL"
        print(
            f"[{mark}] {item['route']} status={item.get('status')} "
            f"v2={'yes' if item.get('marker') else 'no'} h1={item.get('h1')} "
            f"sw/iw={item.get('sw')}/{item.get('iw')} ttfb={item.get('ttfbMs')}ms"
        )
        for failure in item.get("fails", []):
            print(f"       - {failure}")
    for item in mobile:
        mark = "PASS" if item["ok"] else "FAIL"
        print(f"[{mark}] {item['route']} @{item['width']} sw/iw={item['sw']}/{item['iw']}")
        for failure in item["fails"]:
            print(f"       - {failure}")
    if bad_links:
        print(f"[FAIL] bad internal links: {len(bad_links)}")
        for bad in bad_links[:10]:
            print(f"       - {bad['url']} -> {bad.get('status')} {bad.get('error', '')}")
    print(f"\n{passed}/{checks} checks passed")
    print(f"json: {json_path}")
    print(f"markdown: {md_path}")
    return 0 if not failures else 1


if __name__ == "__main__":
    sys.exit(main())
