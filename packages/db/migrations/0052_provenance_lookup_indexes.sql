-- Lookup indexes for public provenance projections.
-- The qualification view computes the latest review per candidate and the
-- change-event count per fact with LATERAL subqueries; without these indexes
-- each fact rescans change_events/reviews, which becomes O(facts × events) for
-- a qualification with ~1.6k facts.
CREATE INDEX IF NOT EXISTS change_events_fact_id_idx ON change_events (fact_id);
CREATE INDEX IF NOT EXISTS reviews_candidate_created_idx ON reviews (candidate_fact_id, created_at DESC, id DESC);
