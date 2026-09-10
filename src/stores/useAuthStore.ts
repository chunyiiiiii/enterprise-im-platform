import { create } from "zustand"
import { persist } from "zustand/middleware"
import type {
  CurrentSessionDTO,
  LoginResponseDTO,
  PermissionCode,
  RoleCode,
  UserDTO,
} from "@shared/contracts"
import type { User } from "@/types"
import { authApi } from "@/services/auth-api"
import { httpClient } from "@/services/http"

type SessionStatus = "idle" | "restoring" | "authenticated" | "anonymous"

interface AuthState {
  user: User | null
  permissions: PermissionCode[]
  roles: RoleCode[]
  isAuthenticated: boolean
  needsOnboarding: boolean
  sessionStatus: SessionStatus
  completeLogin: (session: LoginResponseDTO) => void
  restoreSession: () => Promise<boolean>
  logout: () => Promise<void>
  dismissOnboarding: () => void
  hasPermission: (permission: PermissionCode) => boolean
}

function mapUser(user: UserDTO): User {
  return {
    id: user.id,
    name: user.name,
    avatar: user.avatarUrl ?? "",
    status: user.presence,
    email: user.email ?? undefined,
    phone: user.phone ?? undefined,
    region: user.region ?? undefined,
    signature: user.signature ?? undefined,
    isOfficial: user.isOfficial,
    isRobot: user.isRobot,
  }
}

function sessionState(session: CurrentSessionDTO) {
  return {
    user: mapUser(session.user),
    permissions: session.permissions,
    roles: session.roles,
    isAuthenticated: true,
    sessionStatus: "authenticated" as const,
  }
}

const anonymousState = {
  user: null,
  permissions: [] as PermissionCode[],
  roles: [] as RoleCode[],
  isAuthenticated: false,
  needsOnboarding: false,
  sessionStatus: "anonymous" as const,
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      ...anonymousState,
      sessionStatus: "idle",
      completeLogin: (session) =>
        set({ ...sessionState(session), needsOnboarding: session.isFirstLogin }),
      restoreSession: async () => {
        if (get().sessionStatus === "restoring") {
          return get().isAuthenticated
        }
        const hasRefreshToken = Boolean(httpClient.getRefreshToken())
        const hasAccessToken = Boolean(httpClient.getAccessToken())
        if (!hasRefreshToken && !hasAccessToken) {
          set(anonymousState)
          return false
        }

        set({ sessionStatus: "restoring" })
        try {
          const session = hasRefreshToken
            ? await authApi.refresh()
            : await authApi.getCurrentSession()
          set(sessionState(session))
          return true
        } catch {
          httpClient.clearSession()
          set(anonymousState)
          return false
        }
      },
      logout: async () => {
        set(anonymousState)
        await authApi.logout().catch(() => undefined)
      },
      dismissOnboarding: () => set({ needsOnboarding: false }),
      hasPermission: (permission) => get().permissions.includes(permission),
    }),
    {
      name: "auth-storage",
      partialize: ({ user, permissions, roles, isAuthenticated, needsOnboarding }) => ({
        user,
        permissions,
        roles,
        isAuthenticated,
        needsOnboarding,
      }),
    },
  ),
)
