ALTER TABLE "UserSetting" ADD COLUMN "chatBackground" TEXT;

ALTER TABLE "NotificationSetting" ADD COLUMN "mentionNotificationsEnabled" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "NotificationSetting" ADD COLUMN "draftReminderEnabled" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "NotificationSetting" ADD COLUMN "doNotDisturbEnabled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "NotificationSetting" ADD COLUMN "doNotDisturbAllDay" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "NotificationSetting" ADD COLUMN "doNotDisturbStart" TEXT NOT NULL DEFAULT '22:00';
ALTER TABLE "NotificationSetting" ADD COLUMN "doNotDisturbEnd" TEXT NOT NULL DEFAULT '08:00';
