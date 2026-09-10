-- DropIndex
DROP INDEX "Device_deviceId_key";

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_DepartmentMember" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "departmentId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "jobTitle" TEXT,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "isManager" BOOLEAN NOT NULL DEFAULT false,
    "canBroadcast" BOOLEAN NOT NULL DEFAULT false,
    "canViewDepartment" BOOLEAN NOT NULL DEFAULT true,
    "joinedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DepartmentMember_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "DepartmentMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_DepartmentMember" ("canBroadcast", "canViewDepartment", "departmentId", "id", "isManager", "jobTitle", "joinedAt", "userId") SELECT "canBroadcast", "canViewDepartment", "departmentId", "id", "isManager", "jobTitle", "joinedAt", "userId" FROM "DepartmentMember";
DROP TABLE "DepartmentMember";
ALTER TABLE "new_DepartmentMember" RENAME TO "DepartmentMember";
CREATE INDEX "DepartmentMember_userId_idx" ON "DepartmentMember"("userId");
CREATE UNIQUE INDEX "DepartmentMember_departmentId_userId_key" ON "DepartmentMember"("departmentId", "userId");
CREATE TABLE "new_User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "enterpriseId" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "email" TEXT,
    "passwordHash" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "avatarUrl" TEXT,
    "employeeNumber" TEXT,
    "status" TEXT NOT NULL DEFAULT 'active',
    "presence" TEXT NOT NULL DEFAULT 'offline',
    "isOfficial" BOOLEAN NOT NULL DEFAULT false,
    "isRobot" BOOLEAN NOT NULL DEFAULT false,
    "loginEnabled" BOOLEAN NOT NULL DEFAULT true,
    "multiDeviceEnabled" BOOLEAN NOT NULL DEFAULT true,
    "maxDevices" INTEGER NOT NULL DEFAULT 3,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "deletedAt" DATETIME,
    CONSTRAINT "User_enterpriseId_fkey" FOREIGN KEY ("enterpriseId") REFERENCES "Enterprise" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_User" ("avatarUrl", "createdAt", "deletedAt", "email", "employeeNumber", "enterpriseId", "id", "isOfficial", "isRobot", "loginEnabled", "name", "passwordHash", "phone", "presence", "status", "updatedAt", "username") SELECT "avatarUrl", "createdAt", "deletedAt", "email", "employeeNumber", "enterpriseId", "id", "isOfficial", "isRobot", "loginEnabled", "name", "passwordHash", "phone", "presence", "status", "updatedAt", "username" FROM "User";
DROP TABLE "User";
ALTER TABLE "new_User" RENAME TO "User";
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");
CREATE UNIQUE INDEX "User_phone_key" ON "User"("phone");
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE INDEX "User_enterpriseId_status_idx" ON "User"("enterpriseId", "status");
CREATE UNIQUE INDEX "User_enterpriseId_employeeNumber_key" ON "User"("enterpriseId", "employeeNumber");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "Device_userId_deviceId_key" ON "Device"("userId", "deviceId");
