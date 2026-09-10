import { createBrowserRouter, Navigate } from "react-router-dom"
import type { ReactNode } from "react"
import MainLayout from "./layouts/MainLayout"
import ContactList from "./pages/contact/ContactList"
import Workspace from "./pages/workspace/Workspace"
import Me from "./pages/me/Me"
import Login from "./pages/auth/Login"
import Startup from "./pages/auth/Startup"
import ChatRoom from "./pages/chat/ChatRoom"
import ChatSettings from "./pages/chat/ChatSettings"
import NewFriends from "./pages/contact/NewFriends"
import UserProfile from "./pages/contact/UserProfile"
import GeneralSettings from "./pages/me/GeneralSettings"
import NotificationSettings from "./pages/me/NotificationSettings"
import GlobalSearch from "./pages/search/GlobalSearch"
import FileManager from "./pages/file/FileManager"
import GroupList from "./pages/contact/GroupList"
import Favorites from "./pages/me/Favorites"
import { ProtectedRoute } from "./components/auth/ProtectedRoute"
import DepartmentDetail from "./pages/contact/DepartmentDetail"
import { adminRoutes } from "../src-admin/admin-router"
import ChatShell from "./layouts/ChatShell"
import LegalPage from "./pages/me/LegalPage"

const protect = (element: ReactNode) => <ProtectedRoute>{element}</ProtectedRoute>

export const router = createBrowserRouter([
  {
    path: "/",
    element: protect(<MainLayout />),
    children: [
      {
        index: true,
        element: <Navigate to="/chat" replace />,
      },
      {
        path: "chat",
        element: <ChatShell />,
        children: [
          { path: ":id", element: <ChatRoom /> },
        ],
      },
      {
        path: "contact",
        element: <ContactList />,
      },
      {
        path: "workspace",
        element: <Workspace />,
      },
      {
        path: "me",
        element: <Me />,
      },
    ],
  },
  {
    path: "/auth/login",
    element: <Login />,
  },
  {
    path: "/auth/startup",
    element: <Startup />,
  },
  {
    path: "/chat/settings/:id",
    element: protect(<ChatSettings />),
  },
  {
    path: "/contact/organization/:departmentId",
    element: protect(<DepartmentDetail />),
  },
  {
    path: "/contact/new",
    element: protect(<NewFriends />),
  },
  {
    path: "/contact/groups",
    element: protect(<GroupList />),
  },
  {
    path: "/contact/profile/:id",
    element: protect(<UserProfile />),
  },
  {
    path: "/settings",
    element: protect(<GeneralSettings />),
  },
  {
    path: "/settings/notification",
    element: protect(<NotificationSettings />),
  },
  { path: "/terms", element: protect(<LegalPage />) },
  { path: "/privacy", element: protect(<LegalPage />) },
  {
    path: "/search",
    element: protect(<GlobalSearch />),
  },
  {
    path: "/files",
    element: protect(<FileManager />),
  },
  {
    path: "/me/favorites",
    element: protect(<Favorites />),
  },
  ...adminRoutes,
])
