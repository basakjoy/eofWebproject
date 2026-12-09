CREATE TABLE "trade_history_records" (
    "id" TEXT NOT NULL,
    "sourceKey" TEXT NOT NULL,
    "clientDateTime" TIMESTAMP(3) NOT NULL,
    "pair" TEXT NOT NULL,
    "move" TEXT NOT NULL,
    "entryPoint" DECIMAL(20,10) NOT NULL,
    "condition" TEXT NOT NULL,
    "exitPoint" TEXT,
    "pnl" DECIMAL(15,2) NOT NULL,
    "exitTime" TIMESTAMP(3),
    "uploadedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "trade_history_records_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "trade_history_records_sourceKey_key" ON "trade_history_records"("sourceKey");
CREATE INDEX "trade_history_records_clientDateTime_idx" ON "trade_history_records"("clientDateTime");

ALTER TABLE "trade_history_records"
ADD CONSTRAINT "trade_history_records_uploadedById_fkey"
FOREIGN KEY ("uploadedById") REFERENCES "users"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
