import { Router } from "express"
import { z } from "zod"
import { sendSuccess } from "../../http/response.js"
import { authenticate, requireAuthContext } from "../../middleware/auth.js"
import { getSettings, updateGeneralSettings, updateNotificationSettings } from "./settings.service.js"

export const settingsRouter = Router()
const notificationSchema = z.object({ receiveMessageNotifications: z.boolean(), receiveCallInvitations: z.boolean(), showMessagePreview: z.boolean(), soundEnabled: z.boolean(), vibrationEnabled: z.boolean(), desktopNotificationsEnabled: z.boolean(), mentionNotificationsEnabled: z.boolean(), draftReminderEnabled: z.boolean(), doNotDisturbEnabled: z.boolean(), doNotDisturbAllDay: z.boolean(), doNotDisturbStart: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/), doNotDisturbEnd: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/) }).partial()
const generalSchema = z.object({ language: z.enum(["zh-CN", "en-US"]), theme: z.enum(["light", "dark", "system"]), fontScale: z.enum(["small", "medium", "large"]), enterToSend: z.boolean(), autoDownloadFiles: z.boolean(), launchOnStartup: z.boolean(), chatBackground: z.string().max(500).nullable() }).partial()

settingsRouter.use("/settings", authenticate)
settingsRouter.get("/settings", async (request, response) => sendSuccess(response, await getSettings(requireAuthContext(request).userId)))
settingsRouter.patch("/settings/notification", async (request, response) => sendSuccess(response, await updateNotificationSettings(requireAuthContext(request).userId, notificationSchema.parse(request.body))))
settingsRouter.patch("/settings/general", async (request, response) => sendSuccess(response, await updateGeneralSettings(requireAuthContext(request).userId, generalSchema.parse(request.body))))
