ALTER TABLE "Friendship" ADD COLUMN "isFavorite" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "ContactPolicy" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "enterpriseId" TEXT NOT NULL,
  "allowDepartmentFriendship" BOOLEAN NOT NULL DEFAULT true,
  "autoAcceptSameDepartment" BOOLEAN NOT NULL DEFAULT false,
  "dailyRequestLimit" INTEGER NOT NULL DEFAULT 30,
  "updatedAt" DATETIME NOT NULL,
  CONSTRAINT "ContactPolicy_enterpriseId_fkey" FOREIGN KEY ("enterpriseId") REFERENCES "Enterprise" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "ContactPolicy_enterpriseId_key" ON "ContactPolicy"("enterpriseId");
