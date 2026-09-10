import type { WorkbenchAppDTO } from "@shared/contracts"
import { httpClient } from "./http"

export const workbenchApi = { list: () => httpClient.get<WorkbenchAppDTO[]>("/workbench") }
