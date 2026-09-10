import type {
  DepartmentDTO,
  DepartmentTreeNodeDTO,
  EnterpriseDTO,
  EntityId,
  OrganizationMemberDTO,
  OrganizationSearchDTO,
  OrganizationUserDTO,
  PaginatedResult,
  PaginationQuery,
  UserDTO,
  UserPresence,
} from "@shared/contracts"
import { httpClient, type QueryValue } from "./http"

function asQuery(value: object): Record<string, QueryValue | QueryValue[]> {
  return value as Record<string, QueryValue | QueryValue[]>
}

export const organizationApi = {
  getEnterprise() {
    return httpClient.get<EnterpriseDTO>("/organization/enterprise")
  },

  listDepartments() {
    return httpClient.get<DepartmentTreeNodeDTO[]>("/organization/departments")
  },

  getDepartment(departmentId: EntityId) {
    return httpClient.get<DepartmentDTO>(`/organization/departments/${departmentId}`)
  },

  listDepartmentMembers(departmentId: EntityId, query: PaginationQuery & { keyword?: string } = {}) {
    return httpClient.get<PaginatedResult<OrganizationMemberDTO>>(
      `/organization/departments/${departmentId}/members`,
      { query: asQuery(query) },
    )
  },

  search(keyword: string) {
    return httpClient.get<OrganizationSearchDTO>("/organization/search", { query: { keyword } })
  },

  getUser(userId: EntityId) {
    return httpClient.get<OrganizationUserDTO>(`/organization/users/${userId}`)
  },

  updatePresence(presence: UserPresence) {
    return httpClient.patch<UserDTO>("/organization/presence", { presence })
  },
}
