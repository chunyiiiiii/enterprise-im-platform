import type { GeneralSettingsDTO, NotificationSettingsDTO, UserSettingsDTO } from "../../../../shared/contracts.js"
import { prisma } from "../../db.js"

function mapNotification(value: Awaited<ReturnType<typeof getNotification>>) : NotificationSettingsDTO {
  return {
    receiveMessageNotifications: value.receiveMessageNotifications,
    receiveCallInvitations: value.receiveCallInvitations,
    showMessagePreview: value.showMessagePreview,
    soundEnabled: value.soundEnabled,
    vibrationEnabled: value.vibrationEnabled,
    desktopNotificationsEnabled: value.desktopNotificationsEnabled,
    mentionNotificationsEnabled: value.mentionNotificationsEnabled,
    draftReminderEnabled: value.draftReminderEnabled,
    doNotDisturbEnabled: value.doNotDisturbEnabled,
    doNotDisturbAllDay: value.doNotDisturbAllDay,
    doNotDisturbStart: value.doNotDisturbStart,
    doNotDisturbEnd: value.doNotDisturbEnd,
  }
}

function mapGeneral(value: Awaited<ReturnType<typeof getGeneral>>) : GeneralSettingsDTO {
  return {
    language: value.language === "en-US" ? "en-US" : "zh-CN",
    theme: value.theme === "light" || value.theme === "dark" ? value.theme : "system",
    fontScale: value.fontScale === "small" || value.fontScale === "large" ? value.fontScale : "medium",
    enterToSend: value.enterToSend,
    autoDownloadFiles: value.autoDownloadFiles,
    launchOnStartup: value.launchOnStartup,
    chatBackground: value.chatBackground,
  }
}

function getNotification(userId: string) { return prisma.notificationSetting.upsert({ where: { userId }, create: { userId }, update: {} }) }
function getGeneral(userId: string) { return prisma.userSetting.upsert({ where: { userId }, create: { userId }, update: {} }) }

export async function getSettings(userId: string): Promise<UserSettingsDTO> {
  const [notification, general] = await Promise.all([getNotification(userId), getGeneral(userId)])
  return { notification: mapNotification(notification), general: mapGeneral(general), updatedAt: new Date(Math.max(notification.updatedAt.getTime(), general.updatedAt.getTime())).toISOString() }
}

export async function updateNotificationSettings(userId: string, input: Partial<NotificationSettingsDTO>) {
  await prisma.notificationSetting.upsert({ where: { userId }, create: { userId, ...input }, update: input })
  return getSettings(userId)
}

export async function updateGeneralSettings(userId: string, input: Partial<GeneralSettingsDTO>) {
  await prisma.userSetting.upsert({ where: { userId }, create: { userId, ...input }, update: input })
  return getSettings(userId)
}
