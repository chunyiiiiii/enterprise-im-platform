import { Router } from "express"
import { z } from "zod"
import { sendSuccess } from "../../http/response.js"
import { authenticate, requireAuthContext } from "../../middleware/auth.js"
import { requirePermission } from "../../middleware/rbac.js"
import { getRequestId } from "../../middleware/request-id.js"
import { createFriendRequest, deleteContact, deleteFriendRequest, getContactPolicy, getRelation, handleFriendRequest, importContacts, listContacts, listFriendRequests, repairFriendship, searchContactUsers, setBlacklist, setFollow, shareContact, updateContact, updateContactPolicy } from "./contact.service.js"
import type { AuditContext } from "../organizations/organization.service.js"

export const contactRouter = Router()
export const adminContactRouter = Router()
const pagination = z.object({ page: z.coerce.number().int().min(1).default(1), pageSize: z.coerce.number().int().min(1).max(100).default(20), keyword: z.string().trim().max(100).optional(), status: z.enum(["pending", "accepted", "rejected", "cancelled"]).optional() })
const param = (value: string | string[] | undefined) => Array.isArray(value) ? value[0] ?? "" : value ?? ""
function context(request: Parameters<typeof requireAuthContext>[0], response: Parameters<typeof getRequestId>[0]): AuditContext { const auth = requireAuthContext(request); return { actorId: auth.userId, enterpriseId: auth.enterpriseId, requestId: getRequestId(response), ip: request.ip } }

contactRouter.use("/contacts", authenticate)
contactRouter.use("/friend-requests", authenticate)
contactRouter.get("/contacts", async (req, res) => { const auth = requireAuthContext(req); const query = pagination.parse(req.query); return sendSuccess(res, await listContacts(auth.userId, auth.enterpriseId, query.page, query.pageSize, query.keyword)) })
contactRouter.get("/contacts/search", async (req, res) => { const auth = requireAuthContext(req); const { keyword } = z.object({ keyword: z.string().trim().min(1).max(100) }).parse(req.query); return sendSuccess(res, await searchContactUsers(auth.userId, auth.enterpriseId, keyword)) })
contactRouter.post("/friend-requests", async (req, res) => { const input = z.object({ userId: z.string().min(1), message: z.string().trim().max(200).optional(), source: z.string().trim().max(50).optional() }).parse(req.body); return sendSuccess(res, await createFriendRequest(context(req, res), input.userId, input.message, input.source), 201) })
contactRouter.get("/friend-requests", async (req, res) => { const auth = requireAuthContext(req); const query = pagination.parse(req.query); return sendSuccess(res, await listFriendRequests(auth.userId, auth.enterpriseId, query.page, query.pageSize, query.status)) })
contactRouter.post("/friend-requests/:id/:action", async (req, res) => { const action = z.enum(["accept", "reject"]).parse(param(req.params.action)); const { alias } = z.object({ alias: z.string().trim().max(50).optional() }).parse(req.body); return sendSuccess(res, await handleFriendRequest(context(req, res), param(req.params.id), action, alias)) })
contactRouter.delete("/friend-requests/:id", async (req, res) => sendSuccess(res, await deleteFriendRequest(context(req, res), param(req.params.id))))
contactRouter.patch("/contacts/:userId", async (req, res) => { const input = z.object({ alias: z.string().trim().max(50).nullable().optional(), tags: z.array(z.string().trim().min(1).max(30)).max(20).optional(), isFavorite: z.boolean().optional() }).parse(req.body); return sendSuccess(res, await updateContact(context(req, res), param(req.params.userId), input)) })
contactRouter.delete("/contacts/:userId", async (req, res) => sendSuccess(res, await deleteContact(context(req, res), param(req.params.userId))))
contactRouter.put("/contacts/:userId/blacklist", async (req, res) => { const { enabled, reason } = z.object({ enabled: z.boolean(), reason: z.string().trim().max(200).optional() }).parse(req.body); return sendSuccess(res, await setBlacklist(context(req, res), param(req.params.userId), enabled, reason)) })
contactRouter.put("/contacts/:userId/follow", async (req, res) => { const { enabled } = z.object({ enabled: z.boolean() }).parse(req.body); return sendSuccess(res, await setFollow(context(req, res), param(req.params.userId), enabled)) })
contactRouter.get("/contacts/:userId/relation", async (req, res) => { const auth = requireAuthContext(req); return sendSuccess(res, await getRelation(auth.userId, param(req.params.userId), auth.enterpriseId)) })
contactRouter.get("/contacts/:userId/share", async (req, res) => { const auth = requireAuthContext(req); return sendSuccess(res, await shareContact(auth.userId, param(req.params.userId), auth.enterpriseId)) })
contactRouter.post("/contacts/import", async (req, res) => { const { csv } = z.object({ csv: z.string().min(1).max(500_000) }).parse(req.body); return sendSuccess(res, await importContacts(context(req, res), csv)) })

adminContactRouter.use(authenticate)
adminContactRouter.get("/friend-requests", requirePermission("contact:read"), async (req, res) => { const auth = requireAuthContext(req); const query = pagination.parse(req.query); return sendSuccess(res, await listFriendRequests(auth.userId, auth.enterpriseId, query.page, query.pageSize, query.status, true)) })
adminContactRouter.post("/friend-requests/:id/:action", requirePermission("contact:write"), async (req, res) => { const action = z.enum(["accept", "reject"]).parse(param(req.params.action)); const { reason } = z.object({ reason: z.string().trim().min(1).max(200) }).parse(req.body); return sendSuccess(res, await handleFriendRequest(context(req, res), param(req.params.id), action, undefined, reason, true)) })
adminContactRouter.get("/contact-policy", requirePermission("contact:read"), async (req, res) => sendSuccess(res, await getContactPolicy(requireAuthContext(req).enterpriseId)))
adminContactRouter.patch("/contact-policy", requirePermission("contact:write"), async (req, res) => { const input = z.object({ allowDepartmentFriendship: z.boolean().optional(), autoAcceptSameDepartment: z.boolean().optional(), dailyRequestLimit: z.number().int().min(1).max(500).optional() }).parse(req.body); return sendSuccess(res, await updateContactPolicy(context(req, res), input)) })
adminContactRouter.post("/contact-relations/repair", requirePermission("contact:write"), async (req, res) => { const input = z.object({ firstUserId: z.string().min(1), secondUserId: z.string().min(1), reason: z.string().trim().min(1).max(200) }).parse(req.body); return sendSuccess(res, await repairFriendship(context(req, res), input.firstUserId, input.secondUserId, input.reason)) })
