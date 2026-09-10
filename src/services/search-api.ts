import type { SearchResultDTO } from "@shared/contracts"
import { httpClient } from "./http"

export const searchApi = { search: (keyword: string, conversationId?: string) => httpClient.get<SearchResultDTO>("/search", { query: { keyword, conversationId } }) }
