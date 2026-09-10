ALTER TABLE "ConversationSetting" ADD COLUMN "hiddenAt" DATETIME;
ALTER TABLE "ConversationSetting" ADD COLUMN "clearBeforeSequence" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "MessageReceipt" ADD COLUMN "burnedAt" DATETIME;
