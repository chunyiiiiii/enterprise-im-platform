import type { GeneralSettingsDTO, NotificationSettingsDTO, UserSettingsDTO } from "@shared/contracts"
import { httpClient } from "./http"

export const settingsApi = {
  get: () => httpClient.get<UserSettingsDTO>("/settings"),
  updateGeneral: (changes: Partial<GeneralSettingsDTO>) => httpClient.patch<UserSettingsDTO>("/settings/general", changes),
  updateNotification: (changes: Partial<NotificationSettingsDTO>) => httpClient.patch<UserSettingsDTO>("/settings/notification", changes),
}
