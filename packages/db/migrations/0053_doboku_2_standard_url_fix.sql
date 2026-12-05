-- 2026-12-05: the MLIT 令和8年度 技術検定 合格基準 PDF moved.  The old
-- 002046710.pdf returns 404; the replacement 002048590.pdf is linked from the
-- official 建設産業・不動産業 page
-- (/tochi_fudousan_kensetsugyo/const/tochi_fudousan_kensetsugyo_const_fr1_000001_00027.html)
-- and was verified live (HTTP 200, same allowlisted domain).  The canonical_url
-- guard keeps the statement idempotent.
UPDATE sources
SET canonical_url = 'https://www.mlit.go.jp/tochi_fudousan_kensetsugyo/const/content/002048590.pdf'
WHERE id = 'source:doboku-2:standard'
  AND canonical_url = 'https://www.mlit.go.jp/tochi_fudousan_kensetsugyo/const/content/002046710.pdf';
