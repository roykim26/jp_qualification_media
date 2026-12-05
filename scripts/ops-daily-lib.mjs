import { ageInDays, formatFactTarget } from './staleness-lib.mjs';

export function groupChecksBySource(checks) {
  const grouped = new Map();
  for (const check of checks) {
    if (!grouped.has(check.source_id)) grouped.set(check.source_id, []);
    grouped.get(check.source_id).push(check);
  }
  return grouped;
}

export function computeFailedStreak(checksDesc) {
  let streak = 0;
  for (const check of checksDesc) {
    if (check.status === 'failed') streak += 1;
    else break;
  }
  return streak;
}

export function classifySource(
  { lastCheck, failedStreak, lastSuccessAt, now },
  config,
) {
  const reasons = [];
  let level = 'info';
  if (lastCheck && config.goneStatusCodes.includes(lastCheck.http_status)) {
    level = 'critical';
    reasons.push('gone_status');
  }
  if (lastCheck && lastCheck.status === 'blocked') {
    level = 'critical';
    reasons.push('blocked');
  }
  if (failedStreak >= config.consecutiveFailureThreshold) {
    level = 'critical';
    reasons.push('consecutive_failures');
  }
  if (level !== 'critical') {
    if (failedStreak > 0) {
      level = 'warning';
      reasons.push('recent_failures');
    }
    const age = ageInDays(lastSuccessAt, now);
    if (age === null || age > config.sourceBehindDays) {
      level = 'warning';
      reasons.push('source_behind');
    }
  }
  return { level, reasons };
}

const levelRank = { critical: 0, warning: 1, info: 2 };

export function buildSourceHealth(sources, checksBySource, now, config) {
  const health = sources.map((source) => {
    const checks = checksBySource.get(source.id) ?? [];
    const lastCheck = checks[0] ?? null;
    const failedStreak = computeFailedStreak(checks);
    const lastSuccess = checks.find(
      (check) => check.status === 'unchanged' || check.status === 'changed',
    );
    const lastSuccessAt = lastSuccess ? lastSuccess.checked_at : null;
    const { level, reasons } = classifySource(
      { lastCheck, failedStreak, lastSuccessAt, now },
      config,
    );
    return {
      sourceId: source.id,
      canonicalUrl: source.canonical_url,
      qualification: source.qualification,
      lastCheckedAt: lastCheck ? lastCheck.checked_at : null,
      lastStatus: lastCheck ? lastCheck.status : null,
      lastHttpStatus: lastCheck ? lastCheck.http_status : null,
      failedStreak,
      lastSuccessAt,
      level,
      reasons,
    };
  });
  health.sort(
    (a, b) =>
      levelRank[a.level] - levelRank[b.level] ||
      b.failedStreak - a.failedStreak ||
      a.sourceId.localeCompare(b.sourceId),
  );
  return health;
}

/**
 * Compare the sources registered in the database with the ones the patrol
 * registry knows about.
 *
 * The registry argument is the parsed registry *object*, not a list of ids,
 * because `capture_only` lives in it. Capture-only sources are fetched for
 * provenance but deliberately never written to the candidate or approval chain
 * (docs/work-package-g-provenance-projection-design.md), so "not in the
 * database" is their design rather than a gap. Reporting them as gaps put the
 * same nine lines into every daily report, which is how a section teaches its
 * readers to skip it. They are counted separately instead.
 *
 * An entry that predates the `capture_only` flag is treated as "should be in
 * the database", so an old registry keeps reporting real gaps.
 */
export function computeCoverageGap(dbSourceIds, registry) {
  if (Array.isArray(registry)) {
    throw new TypeError(
      'computeCoverageGap expects the parsed registry object (capture_only lives in it), not a list of ids',
    );
  }
  const database = new Set(dbSourceIds);
  const registeredIds = Object.keys(registry ?? {});
  const inRegistry = new Set(registeredIds);
  const captureOnlyIds = new Set(
    registeredIds.filter((id) => registry[id]?.capture_only === true),
  );
  return {
    status: 'ok',
    missingFromRegistry: dbSourceIds.filter((id) => !inRegistry.has(id)),
    missingFromDatabase: registeredIds.filter(
      (id) => !database.has(id) && !captureOnlyIds.has(id),
    ),
    captureOnly: captureOnlyIds.size,
  };
}

/**
 * Health of the alert channel itself, judged from the append-only delivery log
 * that scripts/notify-feishu.sh writes.
 *
 * This exists because a broken alert channel is worse than a broken source: the
 * source failure is loud, while a revoked webhook makes every future alert
 * disappear without a trace. It is judged from a local file on purpose — the
 * daily report is a read-only database inspection and must not start making
 * network requests (see docs/runbook.md, "人工日检").
 *
 * The `channel_stale` verdict is deliberately a warning, not a conclusion:
 * fourteen quiet days can mean "nothing broke" or "the webhook died", and only
 * a human can tell which.
 */
export function buildNotificationHealth({ records, now, config, reason }) {
  const failureThreshold = config.notificationFailureThreshold ?? 3;
  const staleDays = config.notificationStaleDays ?? 14;

  if (!Array.isArray(records) || records.length === 0) {
    return {
      status: 'not_run',
      level: 'info',
      reason: reason ?? 'no delivery records yet',
      lastAt: null,
      lastOk: null,
      consecutiveFailures: 0,
      lastSuccessAt: null,
      lastFailureReason: null,
    };
  }

  const ordered = [...records].sort((a, b) => {
    const left = Date.parse(a?.at ?? '') || 0;
    const right = Date.parse(b?.at ?? '') || 0;
    return left - right;
  });

  const last = ordered[ordered.length - 1];
  let consecutiveFailures = 0;
  for (let index = ordered.length - 1; index >= 0; index -= 1) {
    if (ordered[index]?.ok === true) break;
    consecutiveFailures += 1;
  }
  const lastSuccess = [...ordered].reverse().find((item) => item?.ok === true);
  const lastFailure = [...ordered].reverse().find((item) => item?.ok !== true);

  let level = 'info';
  let verdict = 'healthy';
  if (last?.ok !== true) {
    if (consecutiveFailures >= failureThreshold) {
      level = 'critical';
      verdict = 'consecutive_failures';
    } else {
      level = 'warning';
      verdict = 'recent_failure';
    }
  } else {
    const age = ageInDays(last.at, now);
    if (age === null || age > staleDays) {
      level = 'warning';
      verdict = 'channel_stale';
    }
  }

  return {
    status: 'ok',
    level,
    reason: verdict,
    lastAt: last?.at ?? null,
    lastOk: last?.ok === true,
    consecutiveFailures,
    lastSuccessAt: lastSuccess?.at ?? null,
    lastFailureReason: lastFailure?.reason ?? null,
    ageDays: last?.ok === true ? ageInDays(last.at, now) : null,
    failureThreshold,
    staleDays,
  };
}

/**
 * Parse the newline-delimited JSON that notify-feishu.sh appends.
 *
 * A truncated last line is normal (the writer is a shell `printf`, not an atomic
 * rename), so unparseable lines are counted and skipped rather than thrown.
 */
export function parseDeliveryLog(text) {
  const records = [];
  let skipped = 0;
  for (const line of String(text ?? '').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed === 'object') records.push(parsed);
      else skipped += 1;
    } catch {
      skipped += 1;
    }
  }
  return { records, skipped };
}

function ageInHours(timestamp, now) {
  if (!timestamp) return null;
  const time = new Date(timestamp).getTime();
  if (!Number.isFinite(time)) return null;
  return (now.getTime() - time) / 3_600_000;
}

function roundedHours(value) {
  return value === null ? null : Math.round(value * 10) / 10;
}

function worstLevel(...levels) {
  if (levels.includes('critical')) return 'critical';
  if (levels.includes('warning')) return 'warning';
  return 'info';
}

/**
 * T08: the patrol/sync clock. The production daily report runs on the same host
 * as the registry, so "how old is the data we are reasoning about?" is the time
 * since the last patrol (report finished_at) or the registry copy, whichever is
 * older. A fresh database with a five-day-old registry is still a five-day-old
 * view of the sources, which is exactly what this number reports.
 */
export function computeSyncDelay({
  registryMtime,
  patrolGeneratedAt,
  now,
  config = {},
}) {
  const patrolAgeHours = ageInHours(patrolGeneratedAt, now);
  const registryAgeHours = ageInHours(registryMtime, now);
  const ages = [patrolAgeHours, registryAgeHours].filter(
    (value) => value !== null && Number.isFinite(value) && value >= 0,
  );
  const warningHours = config.syncDelayWarningHours ?? 48;
  const criticalHours = config.syncDelayCriticalHours ?? 168;
  if (ages.length === 0) {
    return {
      status: 'not_run',
      level: 'info',
      reason: 'no patrol report or registry timestamp',
      ageHours: null,
      patrolAgeHours: null,
      registryAgeHours: null,
      patrolGeneratedAt: patrolGeneratedAt ?? null,
      registryMtime: registryMtime ?? null,
      warningHours,
      criticalHours,
    };
  }
  const ageHours = Math.max(...ages);
  let level = 'info';
  let reason = 'fresh';
  if (ageHours >= criticalHours) {
    level = 'critical';
    reason = 'sync_delay_critical';
  } else if (ageHours >= warningHours) {
    level = 'warning';
    reason = 'sync_delay_warning';
  }
  return {
    status: 'ok',
    level,
    reason,
    ageHours: roundedHours(ageHours),
    patrolAgeHours: roundedHours(patrolAgeHours),
    registryAgeHours: roundedHours(registryAgeHours),
    patrolGeneratedAt: patrolGeneratedAt ?? null,
    registryMtime: registryMtime ?? null,
    warningHours,
    criticalHours,
  };
}

/**
 * T15: patrol age, registry age and the data-sync package age in one object.
 * The manifest is optional on purpose: production does not receive the whole
 * export package (only patrol files are synced), so "not present here" is a
 * fact to record, not an error.
 */
export function buildFreshness({
  now,
  config = {},
  registryMtime = null,
  patrolReport = null,
  dataSyncManifestTime = null,
}) {
  const patrolGeneratedAt =
    patrolReport?.finished_at ?? patrolReport?.finishedAt ?? null;
  const syncDelay = computeSyncDelay({
    registryMtime,
    patrolGeneratedAt,
    now,
    config,
  });
  const dataSyncAgeHours = ageInHours(dataSyncManifestTime, now);
  const manifestWarningHours = config.dataSyncManifestWarningHours ?? 72;
  const manifestCriticalHours = config.dataSyncManifestCriticalHours ?? 168;
  let dataSyncManifestLevel = 'info';
  let dataSyncManifestReason = 'fresh';
  if (dataSyncAgeHours === null) {
    dataSyncManifestLevel = 'info';
    dataSyncManifestReason = 'manifest not present';
  } else if (dataSyncAgeHours >= manifestCriticalHours) {
    dataSyncManifestLevel = 'critical';
    dataSyncManifestReason = 'data_sync_manifest_stale';
  } else if (dataSyncAgeHours >= manifestWarningHours) {
    dataSyncManifestLevel = 'warning';
    dataSyncManifestReason = 'data_sync_manifest_ageing';
  }
  return {
    status: 'ok',
    level: worstLevel(syncDelay.level, dataSyncManifestLevel),
    patrolGeneratedAt,
    registryMtime,
    dataSyncManifestTime,
    syncDelay,
    dataSyncManifest: {
      level: dataSyncManifestLevel,
      reason: dataSyncManifestReason,
      ageHours: roundedHours(dataSyncAgeHours),
      warningHours: manifestWarningHours,
      criticalHours: manifestCriticalHours,
    },
  };
}

/** T08: how long the oldest pending candidate has waited for a reviewer. */
export function computePendingAge({ rows = [], now, config = {} }) {
  const warningDays = config.pendingReviewWarningDays ?? 3;
  const criticalDays = config.pendingReviewCriticalDays ?? 7;
  const total = rows.reduce((sum, row) => sum + (row.pending ?? 0), 0);
  const oldestAt = rows
    .map((row) => row.oldest)
    .filter(Boolean)
    .sort((left, right) => new Date(left) - new Date(right))[0];
  const oldestAgeDays = total === 0 ? null : ageInDays(oldestAt, now);
  let level = 'info';
  let reason = total === 0 ? 'no pending review' : 'within threshold';
  if (total > 0 && oldestAgeDays !== null) {
    if (oldestAgeDays >= criticalDays) {
      level = 'critical';
      reason = 'pending_review_overdue';
    } else if (oldestAgeDays >= warningDays) {
      level = 'warning';
      reason = 'pending_review_ageing';
    }
  }
  return {
    status: 'ok',
    total,
    oldestAt: oldestAt ?? null,
    oldestAgeDays,
    level,
    reason,
    warningDays,
    criticalDays,
  };
}

/**
 * T15: how long an approved fact waits before it becomes public. Approval is
 * `reviews.created_at`; publication is the first `change_events.created_at` for
 * that fact. Only samples where publication follows approval are counted, so a
 * historical backfill cannot produce a negative lag.
 */
export function computeApprovedToPublicLag({ rows = [], config = {} }) {
  const warningHours = config.approvedToPublicLagWarningHours ?? 24;
  const criticalHours = config.approvedToPublicLagCriticalHours ?? 72;
  const lags = rows
    .map((row) => {
      const approved = new Date(row.approved_at).getTime();
      const published = new Date(row.published_at).getTime();
      if (!Number.isFinite(approved) || !Number.isFinite(published)) {
        return null;
      }
      return (published - approved) / 3_600_000;
    })
    .filter((value) => value !== null && Number.isFinite(value) && value >= 0)
    .sort((left, right) => left - right);
  if (lags.length === 0) {
    return {
      status: 'not_run',
      level: 'info',
      reason: 'no approved fact with a publication event',
      sampleCount: 0,
      medianHours: null,
      maxHours: null,
      warningHours,
      criticalHours,
    };
  }
  const medianHours = lags[Math.floor(lags.length / 2)];
  const maxHours = lags[lags.length - 1];
  let level = 'info';
  let reason = 'within threshold';
  if (maxHours >= criticalHours) {
    level = 'critical';
    reason = 'approved_to_public_lag_critical';
  } else if (maxHours >= warningHours) {
    level = 'warning';
    reason = 'approved_to_public_lag_warning';
  }
  return {
    status: 'ok',
    level,
    reason,
    sampleCount: lags.length,
    medianHours: roundedHours(medianHours),
    maxHours: roundedHours(maxHours),
    warningHours,
    criticalHours,
  };
}

export function buildFactsVsBaseline(approvedCounts, baseline) {
  const approved = new Map(
    approvedCounts.map((row) => [row.slug, row.approved]),
  );
  return baseline.qualifications.map((item) => {
    const actual = approved.get(item.slug) ?? 0;
    return {
      slug: item.slug,
      approved: actual,
      expected: item.expectedFacts,
      delta: actual - item.expectedFacts,
    };
  });
}

export function buildDailyReport({
  now,
  config,
  sourceHealth,
  staleness,
  pendingReview,
  factsVsBaseline,
  coverageGap,
  notificationChannel,
  freshness,
  pendingAge,
  approvedToPublicLag,
}) {
  const critical = sourceHealth.filter((item) => item.level === 'critical');
  const warning = sourceHealth.filter((item) => item.level === 'warning');
  const pendingTotal = pendingReview.reduce(
    (sum, item) => sum + item.pending,
    0,
  );
  const channel = notificationChannel ?? {
    status: 'not_run',
    level: 'info',
    reason: 'notification channel was not checked',
  };
  const freshnessResult = freshness ?? {
    status: 'not_run',
    level: 'info',
    reason: 'freshness inputs were not supplied',
    syncDelay: {
      status: 'not_run',
      level: 'info',
      reason: 'freshness inputs were not supplied',
      ageHours: null,
    },
    dataSyncManifest: {
      level: 'info',
      reason: 'manifest not present',
      ageHours: null,
    },
  };
  const pendingAgeResult = pendingAge ?? {
    status: 'ok',
    total: pendingTotal,
    oldestAt: null,
    oldestAgeDays: null,
    level: 'info',
    reason: pendingTotal === 0 ? 'no pending review' : 'age not supplied',
    warningDays: config.pendingReviewWarningDays ?? 3,
    criticalDays: config.pendingReviewCriticalDays ?? 7,
  };
  const lagResult = approvedToPublicLag ?? {
    status: 'not_run',
    level: 'info',
    reason: 'lag sample was not supplied',
    sampleCount: 0,
    medianHours: null,
    maxHours: null,
    warningHours: config.approvedToPublicLagWarningHours ?? 24,
    criticalHours: config.approvedToPublicLagCriticalHours ?? 72,
  };
  const syncDelay = freshnessResult.syncDelay ?? {
    status: 'not_run',
    level: 'info',
    reason: 'no sync clock',
    ageHours: null,
  };
  const manifest = freshnessResult.dataSyncManifest ?? {
    level: 'info',
    reason: 'manifest not present',
    ageHours: null,
  };
  const todayActions = [];
  for (const item of critical) {
    todayActions.push({
      kind: 'source_critical',
      target: item.sourceId,
      detail: `${item.reasons.join(', ')}（连续失败 ${item.failedStreak}，最近状态 ${item.lastStatus ?? '从未检查'}）`,
    });
  }
  // A dead alert channel belongs at the same level as a dead source: it is what
  // stops every other finding on this page from ever reaching a person.
  if (channel.level === 'critical') {
    todayActions.push({
      kind: 'notification_channel',
      target: channel.lastFailureReason ?? 'feishu',
      detail: `告警通道连续失败 ${channel.consecutiveFailures} 次（最近 ${channel.lastAt ?? '未知'}）；修好之前所有告警都发不出去`,
    });
  }
  // A registry older than the database is not a data problem, it is a problem
  // with the coverage check itself: every source added since the last patrol is
  // invisible to the "is everything being watched?" question. It is an action
  // but not a critical one — the same treatment as a review backlog — so it
  // never pages; paging daily until someone runs patrol would only teach people
  // to ignore the channel.
  if (
    coverageGap.status === 'ok' &&
    coverageGap.missingFromRegistry.length > 0
  ) {
    todayActions.push({
      kind: 'patrol_registry_stale',
      target: 'var/patrol/registry.json',
      detail: `巡检清单比数据库旧，缺 ${coverageGap.missingFromRegistry.length} 个来源（${coverageGap.missingFromRegistry.join(', ')}）；重跑一次巡检即可补齐`,
    });
  }
  if (syncDelay.level === 'warning' || syncDelay.level === 'critical') {
    todayActions.push({
      kind: 'sync_delay',
      severity: syncDelay.level,
      target: 'var/patrol/registry.json',
      detail: `巡检/同步产物已 ${syncDelay.ageHours} 小时未更新（warning ${syncDelay.warningHours}h / critical ${syncDelay.criticalHours}h）；本机采集后需执行 patrol:sync`,
    });
  }
  if (manifest.level === 'warning' || manifest.level === 'critical') {
    todayActions.push({
      kind: 'data_sync_manifest_stale',
      severity: manifest.level,
      target: 'var/data-sync/production/manifest.json',
      detail: `数据同步包已 ${manifest.ageHours} 小时未更新（warning ${manifest.warningHours}h / critical ${manifest.criticalHours}h）`,
    });
  }
  if (
    pendingAgeResult.level === 'warning' ||
    pendingAgeResult.level === 'critical'
  ) {
    todayActions.push({
      kind: 'pending_review_overdue',
      severity: pendingAgeResult.level,
      target: 'candidate_facts',
      detail: `最旧待审候选已 ${pendingAgeResult.oldestAgeDays} 天未处理（warning ${pendingAgeResult.warningDays}d / critical ${pendingAgeResult.criticalDays}d）`,
    });
  }
  if (lagResult.level === 'warning' || lagResult.level === 'critical') {
    todayActions.push({
      kind: 'approved_to_public_lag',
      severity: lagResult.level,
      target: 'change_events',
      detail: `批准到公开最长 ${lagResult.maxHours} 小时（中位 ${lagResult.medianHours}h；warning ${lagResult.warningHours}h / critical ${lagResult.criticalHours}h）`,
    });
  }
  for (const item of pendingReview) {
    if (item.pending > 0) {
      todayActions.push({
        kind: 'pending_review',
        target: item.slug,
        detail: `待审核候选 ${item.pending} 条`,
      });
    }
  }
  for (const fact of staleness.dueFacts.slice(0, 10)) {
    todayActions.push({
      kind: 'due_fact',
      target: formatFactTarget(fact),
      detail: `已 ${fact.ageDays} 天未复核（窗口 ${fact.windowDays} 天）`,
    });
  }
  const hasCritical =
    critical.length > 0 ||
    channel.level === 'critical' ||
    freshnessResult.level === 'critical' ||
    pendingAgeResult.level === 'critical' ||
    lagResult.level === 'critical';
  return {
    // `status` answers one question only: did the report get produced? The cron
    // wrapper parses this field to tell a broken run from a working one, so a
    // run that found critical problems still says `ok` here. That is easy to
    // misread as "everything is fine", so the health verdict lives in
    // `overallStatus` and the boolean lives in `hasCritical`.
    status: 'ok',
    reportStatus: 'ok',
    overallStatus: hasCritical ? 'action_needed' : 'ok',
    checkedAt: now.toISOString(),
    referenceYear: staleness.referenceYear,
    config: {
      consecutiveFailureThreshold: config.consecutiveFailureThreshold,
      sourceBehindDays: config.sourceBehindDays,
      goneStatusCodes: config.goneStatusCodes,
      notificationFailureThreshold: config.notificationFailureThreshold,
      notificationStaleDays: config.notificationStaleDays,
      syncDelayWarningHours: config.syncDelayWarningHours,
      syncDelayCriticalHours: config.syncDelayCriticalHours,
      pendingReviewWarningDays: config.pendingReviewWarningDays,
      pendingReviewCriticalDays: config.pendingReviewCriticalDays,
      approvedToPublicLagWarningHours: config.approvedToPublicLagWarningHours,
      approvedToPublicLagCriticalHours: config.approvedToPublicLagCriticalHours,
      dataSyncManifestWarningHours: config.dataSyncManifestWarningHours,
      dataSyncManifestCriticalHours: config.dataSyncManifestCriticalHours,
    },
    summary: {
      sources: sourceHealth.length,
      critical: critical.length,
      warning: warning.length,
      dueFacts: staleness.summary.dueFacts,
      dueSources: staleness.summary.sourcesBehindOnSnapshot,
      pendingReview: pendingTotal,
      factsBelowBaseline: factsVsBaseline.filter((item) => item.delta < 0)
        .length,
      coverageGap:
        coverageGap.status === 'ok'
          ? coverageGap.missingFromRegistry.length
          : null,
      notificationLevel: channel.level ?? 'info',
      syncDelayHours: syncDelay.status === 'ok' ? syncDelay.ageHours : null,
      syncDelayLevel: syncDelay.level ?? 'info',
      dataSyncManifestAgeHours: manifest.ageHours ?? null,
      dataSyncManifestLevel: manifest.level ?? 'info',
      pendingOldestAgeDays: pendingAgeResult.oldestAgeDays ?? null,
      pendingAgeLevel: pendingAgeResult.level ?? 'info',
      approvedToPublicLagMedianHours: lagResult.medianHours ?? null,
      approvedToPublicLagMaxHours: lagResult.maxHours ?? null,
      approvedToPublicLagLevel: lagResult.level ?? 'info',
    },
    hasCritical,
    todayActions,
    sourceHealth,
    notificationChannel: channel,
    staleness: {
      summary: staleness.summary,
      dueFacts: staleness.dueFacts,
      dueSources: staleness.dueSources,
    },
    pendingReview,
    factsVsBaseline,
    coverageGap,
    freshness: freshnessResult,
    pendingAge: pendingAgeResult,
    approvedToPublicLag: lagResult,
  };
}

export function renderMarkdown(report) {
  const lines = [];
  lines.push(`# 运营日检 ${report.checkedAt}`);
  lines.push('');
  lines.push('## 今日需处理');
  lines.push('');
  if (report.todayActions.length === 0) {
    lines.push('无。所有来源健康，无到期事实，无待审候选。');
  } else {
    for (const action of report.todayActions) {
      lines.push(`- **${action.kind}** \`${action.target}\`：${action.detail}`);
    }
  }
  lines.push('');
  lines.push('## 摘要');
  lines.push('');
  const summary = report.summary;
  // First line on purpose: a reader who stops after the 摘要 block must not
  // come away thinking a report full of critical findings is a healthy one.
  lines.push(
    `- 整体状态：${report.overallStatus === 'action_needed' ? '需要处理（见上）' : '正常'}`,
  );
  lines.push(
    `- 来源 ${summary.sources}：critical ${summary.critical}／warning ${summary.warning}`,
  );
  lines.push(
    `- 到期事实 ${summary.dueFacts}；快照滞后来源 ${summary.dueSources}`,
  );
  lines.push(`- 待审候选 ${summary.pendingReview}`);
  lines.push(`- 低于基线的资格 ${summary.factsBelowBaseline}`);
  lines.push(
    `- 巡检覆盖缺口 ${summary.coverageGap === null ? '未检查（先跑一次巡检）' : summary.coverageGap === 0 ? '0' : `${summary.coverageGap}（巡检清单过期，见上）`}`,
  );
  lines.push(`- 告警通道 ${summary.notificationLevel ?? 'info'}`);
  lines.push(
    `- 巡检/同步延迟 ${summary.syncDelayHours === null ? '未检查' : `${summary.syncDelayHours} 小时`}（${summary.syncDelayLevel ?? 'info'}）`,
  );
  lines.push(
    `- 数据同步包 ${summary.dataSyncManifestAgeHours === null ? '未提供' : `${summary.dataSyncManifestAgeHours} 小时`}（${summary.dataSyncManifestLevel ?? 'info'}）`,
  );
  lines.push(
    `- 最旧待审 ${summary.pendingOldestAgeDays === null ? '无/未检查' : `${summary.pendingOldestAgeDays} 天`}（${summary.pendingAgeLevel ?? 'info'}）`,
  );
  lines.push(
    `- 批准→公开 ${summary.approvedToPublicLagMaxHours === null ? '无样本' : `最长 ${summary.approvedToPublicLagMaxHours}h／中位 ${summary.approvedToPublicLagMedianHours}h`}（${summary.approvedToPublicLagLevel ?? 'info'}）`,
  );
  lines.push('');
  const freshness = report.freshness ?? {};
  const syncDelay = freshness.syncDelay ?? {};
  const manifest = freshness.dataSyncManifest ?? {};
  lines.push('## 数据时效');
  lines.push('');
  lines.push(
    `- 巡检报告生成：${freshness.patrolGeneratedAt ?? '未读取'}（${syncDelay.patrolAgeHours ?? '-'} 小时前）`,
  );
  lines.push(
    `- registry 时间：${freshness.registryMtime ?? '未读取'}（${syncDelay.registryAgeHours ?? '-'} 小时前）`,
  );
  lines.push(
    `- sync_delay：${syncDelay.ageHours ?? '-'} 小时，级别 ${syncDelay.level ?? 'info'}；阈值 warning ${syncDelay.warningHours ?? '-'}h／critical ${syncDelay.criticalHours ?? '-'}h`,
  );
  lines.push(
    `- 数据同步包：${freshness.dataSyncManifestTime ?? '未提供'}（${manifest.ageHours ?? '-'} 小时，${manifest.level ?? 'info'}；阈值 warning ${manifest.warningHours ?? '-'}h／critical ${manifest.criticalHours ?? '-'}h）`,
  );
  lines.push('');
  const pendingAge = report.pendingAge ?? {};
  const lag = report.approvedToPublicLag ?? {};
  lines.push('## 待审与发布时延');
  lines.push('');
  lines.push(
    `- 待审候选：${pendingAge.total ?? summary.pendingReview} 条；最旧 ${pendingAge.oldestAgeDays ?? '-'} 天（${pendingAge.level ?? 'info'}；warning ${pendingAge.warningDays ?? '-'}d／critical ${pendingAge.criticalDays ?? '-'}d）`,
  );
  lines.push(
    `- 批准→公开：样本 ${lag.sampleCount ?? 0}；中位 ${lag.medianHours ?? '-'}h；最长 ${lag.maxHours ?? '-'}h（${lag.level ?? 'info'}；warning ${lag.warningHours ?? '-'}h／critical ${lag.criticalHours ?? '-'}h）`,
  );
  lines.push('');
  lines.push('## 通知渠道');
  lines.push('');
  const channel = report.notificationChannel ?? { status: 'not_run' };
  if (channel.status !== 'ok') {
    lines.push(
      `未检查：${channel.reason ?? 'no delivery records'}（跑一次 \`sh scripts/notify-feishu.sh --test\` 即可产生记录）`,
    );
  } else {
    lines.push(`- 级别：${channel.level}（${channel.reason}）`);
    lines.push(
      `- 最近一次投递：${channel.lastAt ?? '未知'}（${channel.lastOk ? '成功' : `失败：${channel.lastFailureReason ?? '未知原因'}`}）`,
    );
    lines.push(`- 连续失败：${channel.consecutiveFailures}`);
    lines.push(`- 最近一次成功：${channel.lastSuccessAt ?? '从未'}`);
    if (channel.reason === 'channel_stale') {
      lines.push(
        `- ⚠ 通道已 ${channel.ageDays} 天没有成功投递（阈值 ${channel.staleDays} 天）。可能是长期无故障，也可能是 webhook 已失效——手动跑一次 \`--test\` 可区分。`,
      );
    }
  }
  lines.push('');
  lines.push('## 来源健康');
  lines.push('');
  lines.push('| 来源 | 级别 | 最近检查 | 状态 | 连续失败 | 原因 |');
  lines.push('| --- | --- | --- | --- | --- | --- |');
  for (const item of report.sourceHealth) {
    lines.push(
      `| ${item.sourceId} | ${item.level} | ${item.lastCheckedAt ?? '从未'} | ${item.lastStatus ?? '-'} | ${item.failedStreak} | ${item.reasons.join(', ') || '-'} |`,
    );
  }
  lines.push('');
  lines.push('## facts 对基线（只读比对）');
  lines.push('');
  lines.push('| 资格 | 已批准 | 基线 | 差值 |');
  lines.push('| --- | --- | --- | --- |');
  for (const item of report.factsVsBaseline) {
    lines.push(
      `| ${item.slug} | ${item.approved} | ${item.expected} | ${item.delta} |`,
    );
  }
  lines.push('');
  lines.push('## 待审队列');
  lines.push('');
  if (report.pendingReview.length === 0) {
    lines.push('无待审候选。');
  } else {
    for (const item of report.pendingReview) {
      lines.push(`- ${item.slug}：${item.pending}`);
    }
  }
  lines.push('');
  lines.push('## 到期事实（前 20）');
  lines.push('');
  if (report.staleness.dueFacts.length === 0) {
    lines.push('无。');
  } else {
    for (const fact of report.staleness.dueFacts.slice(0, 20)) {
      lines.push(
        `- ${formatFactTarget(fact)}：${fact.ageDays} 天（窗口 ${fact.windowDays}）`,
      );
    }
  }
  lines.push('');
  lines.push('## 巡检覆盖缺口');
  lines.push('');
  if (report.coverageGap.status !== 'ok') {
    lines.push(`未检查：${report.coverageGap.reason}`);
  } else {
    lines.push(
      `库有登记但巡检清单缺失：${report.coverageGap.missingFromRegistry.length ? report.coverageGap.missingFromRegistry.join(', ') : '无'}`,
    );
    if (report.coverageGap.missingFromRegistry.length > 0) {
      lines.push(
        '这一行不是数据缺口，是巡检清单比数据库旧：上面这些来源是在上一次巡检之后才入库的，重跑一次巡检即可补齐。',
      );
    }
    lines.push(
      `巡检清单有但库未登记：${report.coverageGap.missingFromDatabase.length ? report.coverageGap.missingFromDatabase.join(', ') : '无'}`,
    );
    if (report.coverageGap.captureOnly > 0) {
      lines.push(
        `另有 ${report.coverageGap.captureOnly} 个 capture-only 来源按设计不入库（只抓取存档，不写候选链）`,
      );
    }
  }
  lines.push('');
  return lines.join('\n');
}
