-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "user_role" AS ENUM ('CUSTOMER', 'DRIVER', 'ADMIN');

-- CreateEnum
CREATE TYPE "ride_status" AS ENUM ('REQUESTED', 'ACCEPTED', 'DRIVER_ARRIVING', 'STARTED', 'COMPLETED', 'CANCELLED');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "email" VARCHAR(254) NOT NULL,
    "password_hash" VARCHAR(255) NOT NULL,
    "role" "user_role" NOT NULL DEFAULT 'CUSTOMER',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rides" (
    "id" UUID NOT NULL,
    "customer_id" UUID NOT NULL,
    "driver_id" UUID,
    "pickup" VARCHAR(255) NOT NULL,
    "destination" VARCHAR(255) NOT NULL,
    "estimated_distance" DECIMAL(8,2) NOT NULL,
    "estimated_fare" DECIMAL(10,2) NOT NULL,
    "status" "ride_status" NOT NULL DEFAULT 'REQUESTED',
    "requested_at" TIMESTAMPTZ(3) NOT NULL,
    "notes" VARCHAR(500),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "rides_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ride_status_history" (
    "id" UUID NOT NULL,
    "ride_id" UUID NOT NULL,
    "previous_status" "ride_status",
    "new_status" "ride_status" NOT NULL,
    "changed_by" UUID NOT NULL,
    "timestamp" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ride_status_history_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "idx_users_role_name" ON "users"("role", "name");

-- CreateIndex
CREATE INDEX "idx_rides_status_created_at" ON "rides"("status", "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_rides_customer_created_at" ON "rides"("customer_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_rides_driver_status_created_at" ON "rides"("driver_id", "status", "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_rides_created_at" ON "rides"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_rides_requested_at" ON "rides"("requested_at");

-- CreateIndex
CREATE INDEX "idx_ride_status_history_ride_timestamp" ON "ride_status_history"("ride_id", "timestamp" ASC);

-- CreateIndex
CREATE INDEX "idx_ride_status_history_changed_by" ON "ride_status_history"("changed_by");

-- AddForeignKey
ALTER TABLE "rides" ADD CONSTRAINT "rides_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rides" ADD CONSTRAINT "rides_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ride_status_history" ADD CONSTRAINT "ride_status_history_ride_id_fkey" FOREIGN KEY ("ride_id") REFERENCES "rides"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ride_status_history" ADD CONSTRAINT "ride_status_history_changed_by_fkey" FOREIGN KEY ("changed_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Custom Integrity Constraints & Partial Unique Indexes
ALTER TABLE "rides"
    ADD CONSTRAINT "chk_rides_estimated_distance_positive"
        CHECK ("estimated_distance" > 0),
    ADD CONSTRAINT "chk_rides_estimated_fare_non_negative"
        CHECK ("estimated_fare" >= 0),
    ADD CONSTRAINT "chk_rides_status_driver_coherence"
        CHECK (
            ("status" = 'REQUESTED' AND "driver_id" IS NULL)
            OR ("status" IN ('ACCEPTED', 'DRIVER_ARRIVING', 'STARTED', 'COMPLETED') AND "driver_id" IS NOT NULL)
            OR ("status" = 'CANCELLED')
        );

ALTER TABLE "ride_status_history"
    ADD CONSTRAINT "chk_history_status_changed"
        CHECK ("previous_status" IS DISTINCT FROM "new_status");

CREATE UNIQUE INDEX "uq_rides_driver_single_active"
    ON "rides" ("driver_id")
    WHERE "status" IN ('ACCEPTED', 'DRIVER_ARRIVING', 'STARTED');

CREATE UNIQUE INDEX "uq_users_email_lower"
    ON "users" (LOWER("email"));
