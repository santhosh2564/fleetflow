-- Additive migration for restart-safe, race-proof duplicate booking protection.
-- Existing rows and requests omitting Idempotency-Key remain valid (PostgreSQL allows multiple NULLs).

-- AlterTable
ALTER TABLE "rides"
    ADD COLUMN "idempotency_key" VARCHAR(100),
    ADD COLUMN "request_fingerprint" CHAR(64);

-- CreateIndex
CREATE UNIQUE INDEX "uq_rides_customer_idempotency_key"
    ON "rides"("customer_id", "idempotency_key");
