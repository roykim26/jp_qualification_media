import { describe, expect, it } from 'vitest';
import { buildPublicCalendarEvents } from '../packages/schema/src/calendar.js';
import { buildQualificationComparison } from '../packages/schema/src/compare.js';
import { buildCalendarIcs } from '../packages/schema/src/ics.js';
import { launchQualifications } from '../packages/schema/src/qualifications.js';
import { buildPublicQualificationView } from '../services/api/src/public-view.js';
import { app } from '../services/api/src/server.js';

describe('public qualification read path', () => {
  it('returns awaiting_official when no non-synthetic approved facts exist', () => {
    const qualification = launchQualifications.find(
      (item) => item.slug === 'it-passport',
    );
    if (!qualification) throw new Error('IT Passport seed missing');
    const view = buildPublicQualificationView(qualification, []);
    expect(view.status).toBe('awaiting_official');
    expect(view.facts).toEqual([]);
    expect(view.officialVerifiedAt).toBeNull();
  });

  it('reports review status without exposing a pending candidate value', () => {
    const qualification = launchQualifications[0];
    const view = buildPublicQualificationView(
      qualification,
      [],
      [
        {
          qualificationSlug: 'takken',
          providerId: null,
          examLevelId: null,
          examComponent: null,
          deliveryMode: null,
          examYear: new Date().getFullYear(),
          factKey: 'fee',
        },
      ],
    );
    expect(view.status).toBe('under_review');
    expect(view.missingReasons.fee).toBe('pending_review');
    expect(JSON.stringify(view)).not.toContain('displayValue');
  });

  it('maps FE subject facts onto the component coverage fields', () => {
    const qualification = launchQualifications.find(
      (item) => item.slug === 'fundamental-it-engineer',
    )!;
    const base = {
      qualificationSlug: 'fundamental-it-engineer' as const,
      examLevelId: null,
      examComponent: 'subject-a',
      deliveryMode: 'cbt',
      examYear: new Date().getFullYear(),
      status: 'approved' as const,
      riskLevel: 'medium' as const,
      sourceId: 'source:fundamental-it:exam',
      sourceSnapshotId: 'snapshot:official',
      synthetic: false,
      verifiedAt: '2026-08-11T00:00:00.000Z',
    };
    const view = buildPublicQualificationView(qualification, [
      {
        ...base,
        factKey: 'exam_subject_a_time',
        valueType: 'integer',
        normalizedValue: 90,
        displayValue: '90分',
      },
      {
        ...base,
        factKey: 'exam_subject_a_format',
        valueType: 'text',
        normalizedValue: '多肢選択式',
        displayValue: '多肢選択式',
      },
      {
        ...base,
        factKey: 'exam_subject_a_question_count',
        valueType: 'integer',
        normalizedValue: 60,
        displayValue: '60問',
      },
    ]);
    expect(view.missingReasons.exam_time).toBeUndefined();
    expect(view.missingReasons.question_format).toBeUndefined();
    expect(view.missingReasons.question_count).toBeUndefined();
    expect(view.status).toBe('partially_announced');
  });

  it('passes field-specific missing reasons into comparison cells', () => {
    const comparison = buildQualificationComparison(
      launchQualifications,
      [],
      ['it-passport', 'takken'],
      { 'it-passport': { fee: 'pending_review' } },
    );
    expect(
      comparison.rows.find((row) => row.key === 'fee')?.cells['it-passport']
        .missingReason,
    ).toBe('pending_review');
  });

  it('uses the latest official verification timestamp', () => {
    const qualification = launchQualifications[0];
    const facts = [
      {
        qualificationSlug: 'takken' as const,
        examLevelId: null,
        examYear: 2026,
        factKey: 'exam_date',
        valueType: 'date' as const,
        normalizedValue: '2026-10-18',
        displayValue: '2026年10月18日',
        status: 'approved' as const,
        riskLevel: 'high' as const,
        sourceId: 'source:takken:retio-exam',
        sourceSnapshotId: 'snapshot:real',
        synthetic: false,
        verifiedAt: '2026-08-11T00:00:00.000Z',
        officialVerifiedAt: '2026-08-11T00:00:00.000Z',
      },
      {
        qualificationSlug: 'takken' as const,
        examLevelId: null,
        examYear: 2026,
        factKey: 'result_date',
        valueType: 'date' as const,
        normalizedValue: '2026-12-02',
        displayValue: '2026年12月2日',
        status: 'approved' as const,
        riskLevel: 'high' as const,
        sourceId: 'source:takken:retio-exam',
        sourceSnapshotId: 'snapshot:real',
        synthetic: false,
        verifiedAt: '2026-08-12T00:00:00.000Z',
        officialVerifiedAt: '2026-08-12T00:00:00.000Z',
      },
    ];
    const view = buildPublicQualificationView(qualification, facts);
    expect(view.status).toBe('partially_announced');
    expect(view.missingReasons).toMatchObject({
      eligibility: 'not_collected',
      fee: 'not_collected',
    });
    expect(view.officialVerifiedAt).toBe('2026-08-12T00:00:00.000Z');
  });

  it('builds calendar events from approved public schedule facts', () => {
    const events = buildPublicCalendarEvents(launchQualifications, [
      {
        qualificationSlug: 'takken',
        examLevelId: null,
        examYear: 2026,
        factKey: 'application_deadline_online',
        valueType: 'date',
        normalizedValue: '2026-07-15',
        displayValue: '2026年7月15日',
        status: 'approved',
        riskLevel: 'high',
        sourceId: 'source:takken:retio-exam',
        sourceSnapshotId: 'snapshot:real',
        synthetic: false,
        verifiedAt: '2026-08-12T00:00:00.000Z',
        sourceUrl: 'https://www.retio.or.jp/exam/',
      },
    ]);
    expect(events).toMatchObject([
      {
        type: 'application_deadline',
        label: '申込締切',
        dateValue: '2026-07-15',
        qualification: { slug: 'takken' },
        startValue: '2026-07-15',
        sequence: 0,
      },
    ]);
  });

  it('expands a multi-date fact into stable calendar occurrences', () => {
    const events = buildPublicCalendarEvents(launchQualifications, [
      {
        qualificationSlug: 'bookkeeping',
        examLevelId: 'bookkeeping:2',
        deliveryMode: 'unified',
        examYear: 2026,
        factKey: 'exam_dates',
        valueType: 'json',
        normalizedValue: '2026-06-14,2026-11-15,2027-02-28',
        displayValue: '2026-06-14、2026-11-15、2027-02-28',
        status: 'approved',
        riskLevel: 'high',
        sourceId: 'source:bookkeeping:calendar-2026',
        sourceSnapshotId: 'snapshot:official',
        synthetic: false,
        verifiedAt: '2026-08-12T00:00:00.000Z',
        sequence: 0,
      },
    ]);
    expect(events.map((event) => event.dateValue)).toEqual([
      '2026-06-14',
      '2026-11-15',
      '2027-02-28',
    ]);
    expect(events.map((event) => event.id)).toEqual([
      'bookkeeping:2026:exam_dates::bookkeeping:2::unified:occurrence:1',
      'bookkeeping:2026:exam_dates::bookkeeping:2::unified:occurrence:2',
      'bookkeeping:2026:exam_dates::bookkeeping:2::unified:occurrence:3',
    ]);
  });

  it('does not turn an undated schedule description into a calendar event', () => {
    expect(
      buildPublicCalendarEvents(launchQualifications, [
        {
          qualificationSlug: 'it-passport',
          examLevelId: null,
          examYear: 2026,
          factKey: 'exam_schedule',
          valueType: 'text',
          normalizedValue: 'year_round',
          displayValue: '通年実施',
          status: 'approved',
          riskLevel: 'high',
          sourceId: 'source:it-passport:jitec-home',
          sourceSnapshotId: 'snapshot:official',
          synthetic: false,
          verifiedAt: '2026-08-12T00:00:00.000Z',
        },
      ]),
    ).toEqual([]);
  });

  it('generates stable UTC ICS events and increments sequence on changes', () => {
    const qualification = launchQualifications.find(
      (item) => item.slug === 'takken',
    )!;
    const event = {
      id: 'takken:2026:exam_date::::',
      type: 'exam_date' as const,
      label: '試験日',
      qualification,
      examYear: 2026,
      displayValue: '2026年10月18日 13時',
      dateValue: '2026-10-18',
      startValue: '2026-10-18T13:00:00+09:00',
      factKey: 'exam_date',
      verifiedAt: '2026-08-12T00:00:00.000Z',
      sourceUrl: 'https://www.retio.or.jp/exam/',
      sequence: 2,
    };
    const first = buildCalendarIcs([event], '宅建 2026年試験日程');
    const changed = buildCalendarIcs(
      [
        {
          ...event,
          startValue: '2026-10-25T13:00:00+09:00',
          dateValue: '2026-10-25',
          sequence: 3,
        },
      ],
      '宅建 2026年試験日程',
    );
    expect(first).toContain('BEGIN:VCALENDAR\r\n');
    expect(first).toContain(
      'UID:takken:2026:exam_date::::@qualification-media',
    );
    expect(first).toContain('DTSTART:20261018T040000Z');
    expect(first).toContain('DTEND:20261018T050000Z');
    expect(first).toContain('SEQUENCE:2');
    expect(changed).toContain(
      'UID:takken:2026:exam_date::::@qualification-media',
    );
    expect(changed).toContain('DTSTART:20261025T040000Z');
    expect(changed).toContain('DTEND:20261025T050000Z');
    expect(changed).toContain('SEQUENCE:3');
  });

  it('gives all-day events an exclusive next-day end', () => {
    const qualification = launchQualifications.find(
      (item) => item.slug === 'bookkeeping',
    )!;
    const ics = buildCalendarIcs(
      [
        {
          id: 'bookkeeping:2026:exam_date::::',
          type: 'exam_date',
          label: '試験日',
          qualification,
          examYear: 2026,
          displayValue: '2026年6月14日',
          dateValue: '2026-06-14',
          startValue: '2026-06-14',
          factKey: 'exam_date',
          verifiedAt: '2026-08-12T00:00:00.000Z',
          sequence: 0,
        },
      ],
      '日商簿記 2026年試験日程',
    );
    expect(ics).toContain('DTSTART;VALUE=DATE:20260614');
    expect(ics).toContain('DTEND;VALUE=DATE:20260615');
  });

  it('does not create an ICS file for events without an exact date', () => {
    const qualification = launchQualifications.find(
      (item) => item.slug === 'it-passport',
    )!;
    expect(
      buildCalendarIcs(
        [
          {
            id: 'it-passport:2026:exam_schedule::::',
            type: 'exam_date',
            label: '試験日',
            qualification,
            examYear: 2026,
            displayValue: '随時実施',
            dateValue: null,
            startValue: null,
            factKey: 'exam_schedule',
            verifiedAt: '2026-08-12T00:00:00.000Z',
            sequence: 0,
          },
        ],
        'ITパスポート 2026年試験日程',
      ),
    ).toBe('');
  });

  it('serves an empty official calendar when no approved facts are configured', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/calendar?year=2026&qualification=takken',
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      data: [],
      query: { year: '2026', qualification: 'takken' },
    });
  });

  it('serves a lightweight calendar summary when ?summary=1', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/calendar?summary=1',
    });
    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.summary).toBe(true);
    expect(Array.isArray(body.data)).toBe(true);
    // Summary events have only the fields the homepage timeline reads.
    for (const event of body.data) {
      expect(typeof event.type).toBe('string');
      expect(typeof event.label).toBe('string');
      expect(typeof event.examYear).toBe('number');
      expect(typeof event.sequence).toBe('number');
      expect(event.qualification).toMatchObject({
        slug: expect.any(String),
        officialNameJa: expect.any(String),
      });
    }
  });

  it('returns 404 instead of an empty ICS download', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/ics/takken/2026',
    });
    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({ error: 'calendar not available' });
  });

  it('routes event ids longer than the old 100-char router limit', async () => {
    // information-security-specialist ids reach 113 chars. Fastify's default
    // maxParamLength=100 answered 414 before the handler ran, which the web
    // proxy surfaced as a 503. A matched route reaches the handler and says
    // "calendar not available" (404) for an unknown id.
    const eventId = 'a'.repeat(113);
    const response = await app.inject({
      method: 'GET',
      url: `/api/v1/ics/information-security-specialist/2026/${eventId}`,
    });
    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({ error: 'calendar not available' });
  });

  it('validates month ICS requests before building a calendar', async () => {
    for (const url of [
      '/api/v1/ics/month/2026-13',
      '/api/v1/ics/month/2026-11?qualification=unknown',
      '/api/v1/ics/month/2026-11?type=unknown',
    ]) {
      const response = await app.inject({ method: 'GET', url });
      expect(response.statusCode).toBe(404);
      expect(response.json()).toEqual({ error: 'not found' });
    }
    const empty = await app.inject({
      method: 'GET',
      url: '/api/v1/ics/month/2026-11',
    });
    expect(empty.statusCode).toBe(404);
    expect(empty.json()).toEqual({ error: 'calendar not available' });
  });

  it('answers 404 for the all-site ICS feed when no approved dates exist', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/ics/all',
    });
    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({ error: 'calendar not available' });
  });

  it('serves the apply-deadline CSV with a BOM and fixed header', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/data/apply-deadline.csv',
    });
    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toContain('text/csv');
    expect(response.headers['content-disposition']).toContain(
      'filename="apply-deadline.csv"',
    );
    expect(response.body.startsWith('\uFEFFqualification_slug,')).toBe(true);
  });

  it('answers 404 for an unknown update entry id', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/updates/evt-1',
    });
    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({ error: 'not found' });
  });

  it('lists all 22 qualifications in the source ledger even without a database', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/sources',
    });
    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.data).toHaveLength(22);
    expect(body.data[0]).toMatchObject({
      qualificationSlug: 'takken',
      qualificationName: '宅地建物取引士',
      institutionName: null,
      officialUrl: null,
      referenceDate: null,
      lastConfirmedAt: null,
    });
  });

  it('builds a qualification comparison from the newest approved facts', () => {
    const comparison = buildQualificationComparison(
      launchQualifications,
      [
        {
          qualificationSlug: 'it-passport',
          examLevelId: null,
          examYear: 2026,
          factKey: 'exam_method',
          valueType: 'text',
          normalizedValue: 'CBT',
          displayValue: 'CBT方式',
          status: 'approved',
          riskLevel: 'medium',
          sourceId: 'source:it-passport:jitec-home',
          sourceSnapshotId: 'snapshot:official',
          synthetic: false,
          verifiedAt: '2026-08-11T00:00:00.000Z',
          sourceUrl: 'https://www3.jitec.ipa.go.jp/JitesCbt/',
        },
        {
          qualificationSlug: 'it-passport',
          examLevelId: null,
          examYear: 2025,
          factKey: 'exam_method',
          valueType: 'text',
          normalizedValue: 'legacy',
          displayValue: '古い方式',
          status: 'approved',
          riskLevel: 'medium',
          sourceId: 'source:it-passport:jitec-home',
          sourceSnapshotId: 'snapshot:official:old',
          synthetic: false,
          verifiedAt: '2025-08-11T00:00:00.000Z',
        },
      ],
      ['it-passport', 'takken', 'fp', 'bookkeeping'],
    );
    expect(comparison.qualifications.map((item) => item.slug)).toEqual([
      'it-passport',
      'takken',
      'fp',
    ]);
    const methodRow = comparison.rows.find((row) => row.key === 'exam_method');
    expect(methodRow?.cells['it-passport'].entries).toMatchObject([
      {
        value: 'CBT方式',
        examYear: 2026,
      },
    ]);
    expect(methodRow?.cells.takken).toMatchObject({ entries: [] });
  });

  it('serves an empty comparison shell when no qualifications are selected', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/compare',
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      data: { qualifications: [] },
      query: { qualifications: [] },
    });
  });

  it('serves an empty updates feed when no database is configured', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/updates?qualification=takken',
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      data: [],
      query: { qualification: 'takken' },
      pagination: { limit: 100, offset: 0, hasMore: false },
    });
  });

  it('paginates the updates feed with bounded limit and offset', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/updates?limit=20&offset=40',
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      data: [],
      pagination: { limit: 20, offset: 40, hasMore: false },
    });
  });

  it('clamps invalid updates pagination parameters to safe bounds', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/updates?limit=500&offset=-5',
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      data: [],
      pagination: { limit: 100, offset: 0, hasMore: false },
    });
  });

  it('serves the IT Passport route with an explicit empty official state', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/qualifications/it-passport',
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      qualification: { slug: 'it-passport' },
      status: 'awaiting_official',
      facts: [],
      officialVerifiedAt: null,
    });
  });

  it('searches qualifications by official name, alias, and slug text', async () => {
    const aliasResponse = await app.inject({
      method: 'GET',
      url: '/api/v1/search/qualifications?q=IT%E3%83%91%E3%82%B9',
    });
    expect(aliasResponse.statusCode).toBe(200);
    expect(aliasResponse.json().data).toMatchObject([
      { slug: 'it-passport', matchedFields: ['ITパスポート', 'ITパス'] },
    ]);

    const slugResponse = await app.inject({
      method: 'GET',
      url: '/api/v1/qualifications?q=FE',
    });
    expect(slugResponse.statusCode).toBe(200);
    expect(slugResponse.json().data).toMatchObject([
      { slug: 'fundamental-it-engineer' },
    ]);
  });

  it('serves the legacy Takken route with the shared qualification view shape', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/qualifications/takken',
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      qualification: { slug: 'takken' },
      status: 'awaiting_official',
      facts: [],
      officialVerifiedAt: null,
    });
  });

  it('returns 404 for an unknown qualification route', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/qualifications/not-a-qualification',
    });
    expect(response.statusCode).toBe(404);
  });

  it('serves a lightweight summary view when ?summary=1', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/qualifications/it-passport?summary=1',
    });
    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.summary).toBe(true);
    expect(body.qualification).toMatchObject({ slug: 'it-passport' });
    expect(Array.isArray(body.facts)).toBe(true);
    // Summary facts have only the fields directoryHighlights() reads.
    for (const fact of body.facts) {
      expect(typeof fact.factKey).toBe('string');
      expect(typeof fact.examYear).toBe('number');
      expect(typeof fact.displayValue).toBe('string');
    }
  });

  it('returns 404 for an unknown qualification even with ?summary=1', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/qualifications/not-a-qualification?summary=1',
    });
    expect(response.statusCode).toBe(404);
  });
});

describe('calendar confirmation provenance (2026-11-25 audit)', () => {
  it('uses officialVerifiedAt, not the placeholder revision verifiedAt', () => {
    const base = {
      qualificationSlug: 'takken' as const,
      examLevelId: null,
      examYear: 2026,
      factKey: 'exam_date',
      valueType: 'date' as const,
      normalizedValue: '2026-10-18',
      displayValue: '2026年10月18日',
      status: 'approved' as const,
      riskLevel: 'high' as const,
      sourceId: 'source:takken:retio-exam',
      sourceSnapshotId: 'snapshot:real',
      synthetic: false,
      verifiedAt: '2026-01-01T00:00:00.000Z',
    };
    const confirmed = buildPublicCalendarEvents(launchQualifications, [
      {
        ...base,
        officialVerifiedAt: '2026-10-13T00:00:00.000Z',
        provenanceStatus: 'verified',
        sourceUrl: 'https://www.retio.or.jp/exam/',
      },
    ]);
    expect(confirmed[0].verifiedAt).toBe('2026-10-13T00:00:00.000Z');
    const unproven = buildPublicCalendarEvents(launchQualifications, [base]);
    expect(unproven[0].verifiedAt).toBe('');
  });
});

// D1 pre-check: lock how the public view expresses "unpublished", "not
// applicable" and "officially withheld" using the existing requiredLevel
// vocabulary. These are runtime tests, not documentation claims.
describe('data lifecycle semantics for D1 pre-check', () => {
  const itPassportFactBase = {
    qualificationSlug: 'it-passport' as const,
    examLevelId: null,
    providerId: null,
    examComponent: null,
    deliveryMode: 'cbt',
    paymentMethod: null,
    examSession: null,
    examYear: 2026,
    valueType: 'text' as const,
    normalizedValue: 'test-value',
    displayValue: 'テスト値',
    status: 'approved' as const,
    riskLevel: 'medium' as const,
    sourceId: 'source:it-passport:jitec-home',
    sourceSnapshotId: 'snapshot:official',
    synthetic: false,
    verifiedAt: '2026-11-01T00:00:00.000Z',
    provenanceStatus: 'verified' as const,
    sourceUrl: 'https://www.ipa.go.jp/shiken/kubun/sg.html',
    officialVerifiedAt: '2026-11-01T00:00:00.000Z',
  };

  it('labels an unpublished official field as not_announced without blocking the page', () => {
    const qualification = launchQualifications.find(
      (item) => item.slug === 'it-passport',
    )!;
    // Satisfy every conditional baseline field except the four annual fields
    // that the official source publishes only for some scopes.
    const publishedFields = [
      'exam_method',
      'application_rule',
      'booking_window',
      'venue_rule',
      'eligibility',
      'fee',
      'exam_subjects',
      'exam_time',
      'question_count',
      'question_format',
      'scoring_method',
      'passing_standard',
    ].map((factKey) => ({ ...itPassportFactBase, factKey }));
    const view = buildPublicQualificationView(qualification, publishedFields);
    expect(view.status).toBe('verified');
    expect(view.missingReasons.application_deadline).toBe('not_announced');
    expect(view.missingReasons.exam_date).toBe('not_announced');
    expect(view.missingReasons.result_date).toBe('not_announced');
  });

  it('keeps not_applicable requirements invisible instead of demanding a fact', () => {
    const qualification = launchQualifications.find(
      (item) => item.slug === 'fp',
    )!;
    // FP's only scoring_method requirements are not_applicable; with no facts
    // the conditional scopes stay closed, so nothing is reported as missing and
    // no placeholder fact is invented.
    const view = buildPublicQualificationView(qualification, []);
    expect(view.status).toBe('awaiting_official');
    expect(view.missingReasons).toEqual({});
    expect(view.facts).toEqual([]);
  });

  it('keeps an officially withheld required field as a visible gap', () => {
    const qualification = launchQualifications.find(
      (item) => item.slug === 'takken',
    )!;
    const view = buildPublicQualificationView(qualification, [
      {
        qualificationSlug: 'takken',
        examLevelId: null,
        examYear: 2026,
        factKey: 'exam_date',
        valueType: 'date',
        normalizedValue: '2026-10-18',
        displayValue: '2026年10月18日',
        status: 'approved',
        riskLevel: 'high',
        sourceId: 'source:takken:retio-exam',
        sourceSnapshotId: 'snapshot:real',
        synthetic: false,
        verifiedAt: '2026-08-11T00:00:00.000Z',
      },
    ]);
    expect(view.status).toBe('partially_announced');
    expect(view.missingReasons.fee).toBe('not_collected');
    expect(view.facts).toHaveLength(1);
  });

  it('never marks a qualification without a contract as verified', () => {
    const qualification = {
      slug: 'unregistered-demo',
      officialNameJa: '未登録デモ資格',
      aliasesJa: [],
      field: 'business',
      category: 'private',
    } as unknown as Parameters<typeof buildPublicQualificationView>[0];
    const view = buildPublicQualificationView(qualification, [
      {
        qualificationSlug: 'unregistered-demo',
        examLevelId: null,
        examYear: 2026,
        factKey: 'exam_date',
        valueType: 'date',
        normalizedValue: '2026-11-15',
        displayValue: '2026年11月15日',
        status: 'approved',
        riskLevel: 'high',
        sourceId: 'source:chintai:exam',
        sourceSnapshotId: 'snapshot:real',
        synthetic: false,
        verifiedAt: '2026-11-29T00:00:00.000Z',
      },
    ] as unknown as Parameters<typeof buildPublicQualificationView>[1]);
    expect(view.status).toBe('partially_announced');
    expect(view.status).not.toBe('verified');
    expect(view.missingReasons['*']).toBe('not_collected');
  });
});

// D1 acceptance scenarios 1-8 for 貸金業務取扱主任者. The view must keep the
// current cycle verified while withholding result statistics, preserve history
// across same-year sessions, and downgrade retired sources instead of silently
// presenting their last known value as current.
describe('kashikin-shuninsha D1 lifecycle scenarios', () => {
  const kashikin = launchQualifications.find(
    (item) => item.slug === 'kashikin-shuninsha',
  )!;
  const base = {
    qualificationSlug: 'kashikin-shuninsha' as const,
    examLevelId: null,
    providerId: null,
    examComponent: null,
    deliveryMode: null,
    paymentMethod: null,
    examSession: '第21回',
    examYear: 2026,
    status: 'approved' as const,
    riskLevel: 'high' as const,
    sourceId: 'source:kashikin-shuninsha:enforcement',
    sourceSnapshotId: 'snapshot:kashikin:official',
    synthetic: false,
    verifiedAt: '2026-11-28T00:00:00.000Z',
    provenanceStatus: 'verified' as const,
    sourceUrl: 'https://www.j-fsa.or.jp/chief/qualifying_exam/enforcement.php',
    officialVerifiedAt: '2026-11-28T00:00:00.000Z',
    sourceActive: true,
  };
  const fact = (factKey: string, displayValue: string, valueType = 'text') => ({
    ...base,
    factKey,
    valueType: valueType as 'text' | 'date' | 'datetime' | 'money' | 'integer',
    normalizedValue: displayValue,
    displayValue,
  });
  const currentFacts = () => [
    fact('application_open', '2026-07-01T00:00:00+09:00', 'datetime'),
    fact('application_deadline', '2026-09-10T17:00:00+09:00', 'datetime'),
    fact('payment_deadline', '2026-09-14T00:00:00+09:00', 'datetime'),
    fact('exam_date', '2026-11-15', 'date'),
    fact('result_date', '2027-01-12T09:00:00+09:00', 'datetime'),
    fact('eligibility', '学歴・年齢・性別・国籍等の制限なし'),
    fact('application_method', 'インターネット申込・郵送申込'),
    fact('fee', '8,500円', 'money'),
    fact('exam_method', '筆記試験（マークシート方式）'),
    fact('exam_subjects', '法及び関係法令・貸付け・保護・財務会計'),
    fact('exam_time', '120', 'integer'),
    fact('question_count', '50', 'integer'),
    fact('question_format', '4肢択一方式'),
    fact('venue_rule', '全国17試験地・22会場'),
  ];

  it('scenario 1: keeps the completed 21st exam as the current verified cycle', () => {
    const view = buildPublicQualificationView(kashikin, currentFacts());
    expect(view.status).toBe('verified');
    expect(view.missingReasons).toEqual({});
    expect(
      view.facts.find((item) => item.factKey === 'exam_date')?.displayValue,
    ).toBe('2026-11-15');
  });

  it('scenario 2 and 5: withholds result statistics until they are published', () => {
    const view = buildPublicQualificationView(kashikin, currentFacts());
    expect(view.missingReasons.pass_rate).toBeUndefined();
    expect(view.missingReasons.passed).toBeUndefined();
    expect(view.facts.some((item) => item.factKey === 'pass_rate')).toBe(false);
    expect(view.facts.some((item) => item.factKey === 'passed')).toBe(false);
    expect(
      view.facts.find((item) => item.factKey === 'result_date')?.displayValue,
    ).toContain('2027-01-12');
  });

  it('scenario 3: keeps the closed application window as an approved fact', () => {
    const view = buildPublicQualificationView(kashikin, currentFacts());
    expect(view.missingReasons.application_deadline).toBeUndefined();
    expect(
      view.facts.find((item) => item.factKey === 'application_deadline')
        ?.displayValue,
    ).toBe('2026-09-10T17:00:00+09:00');
  });

  it('scenario 4: never carries the 21st schedule into an unpublished 22nd', () => {
    const view = buildPublicQualificationView(kashikin, currentFacts());
    expect(view.facts.every((item) => item.examYear !== 2027)).toBe(true);
    const unpublished = buildPublicQualificationView(kashikin, []);
    expect(unpublished.status).toBe('awaiting_official');
    expect(unpublished.facts).toEqual([]);
  });

  it('scenario 6: a retired source surfaces stale_source while keeping the value', () => {
    const view = buildPublicQualificationView(
      kashikin,
      currentFacts().map((item) => ({ ...item, sourceActive: false })),
    );
    expect(view.status).toBe('partially_announced');
    expect(view.missingReasons.exam_date).toBe('stale_source');
    expect(view.missingReasons.fee).toBe('stale_source');
    expect(view.facts).toHaveLength(currentFacts().length);
    expect(view.officialVerifiedAt).toBe('2026-11-28T00:00:00.000Z');
  });

  it('scenario 7: keeps three 2009 sessions separate instead of overwriting', () => {
    const history = [
      ['第1回', '2009-08-30'],
      ['第2回', '2009-11-22'],
      ['第3回', '2009-12-20'],
    ].map(([session, date]) => ({
      ...fact('exam_date', date, 'date'),
      examSession: session,
      examYear: 2009,
      normalizedValue: date,
    }));
    const view = buildPublicQualificationView(kashikin, history);
    expect(view.facts).toHaveLength(3);
    expect(
      view.facts
        .map((item) => `${item.examSession}:${item.displayValue}`)
        .sort(),
    ).toEqual(['第1回:2009-08-30', '第2回:2009-11-22', '第3回:2009-12-20']);
  });

  it('scenario 8: a recovered source becomes current while the old value stays traceable', () => {
    const recovered = currentFacts().map((item) => ({
      ...item,
      sourceActive: false,
      sourceSnapshotId: 'snapshot:kashikin:old',
    }));
    const refreshed = currentFacts().map((item) => ({
      ...item,
      sourceSnapshotId: 'snapshot:kashikin:new',
      sourceUrl:
        'https://www.j-fsa.or.jp/chief/qualifying_exam/enforcement.php',
    }));
    const view = buildPublicQualificationView(kashikin, [
      ...recovered,
      ...refreshed,
    ]);
    expect(view.status).toBe('verified');
    expect(view.missingReasons).toEqual({});
    expect(new Set(view.facts.map((item) => item.sourceSnapshotId))).toEqual(
      new Set(['snapshot:kashikin:old', 'snapshot:kashikin:new']),
    );
  });
});
