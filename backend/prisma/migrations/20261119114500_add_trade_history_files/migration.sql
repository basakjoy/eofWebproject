CREATE TABLE "trade_history_files" (
    "id" TEXT NOT NULL,
    "originalName" TEXT NOT NULL,
    "isPublished" BOOLEAN NOT NULL DEFAULT true,
    "uploadedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "trade_history_files_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "trade_history_records" ADD COLUMN "fileId" TEXT;

INSERT INTO "trade_history_files" ("id", "originalName", "isPublished", "createdAt")
SELECT 'legacy-trade-history', 'Previously uploaded trades', true, CURRENT_TIMESTAMP
WHERE EXISTS (SELECT 1 FROM "trade_history_records");

UPDATE "trade_history_records"
SET "fileId" = 'legacy-trade-history'
WHERE "fileId" IS NULL;

CREATE INDEX "trade_history_files_createdAt_idx" ON "trade_history_files"("createdAt");
CREATE INDEX "trade_history_records_fileId_idx" ON "trade_history_records"("fileId");

ALTER TABLE "trade_history_files"
ADD CONSTRAINT "trade_history_files_uploadedById_fkey"
FOREIGN KEY ("uploadedById") REFERENCES "users"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "trade_history_records"
ADD CONSTRAINT "trade_history_records_fileId_fkey"
FOREIGN KEY ("fileId") REFERENCES "trade_history_files"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
