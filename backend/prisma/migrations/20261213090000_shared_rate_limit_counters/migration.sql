CREATE TABLE "rate_limit_counters" (
    "key" VARCHAR(64) NOT NULL,
    "total_hits" INTEGER NOT NULL DEFAULT 0,
    "expires_at" TIMESTAMPTZ NOT NULL,
    "blocked_until" TIMESTAMPTZ,
    CONSTRAINT "rate_limit_counters_pkey" PRIMARY KEY ("key"),
    CONSTRAINT "rate_limit_counters_total_hits_nonnegative" CHECK ("total_hits" >= 0)
);

CREATE INDEX "rate_limit_counters_expires_at_idx"
    ON "rate_limit_counters"("expires_at");
