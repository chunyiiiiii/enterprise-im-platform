-- Existing members predate the primary-department flag. Mark the earliest
-- membership for each user as primary so migrated demo data remains valid.
UPDATE "DepartmentMember"
SET "isPrimary" = true
WHERE "id" = (
  SELECT "candidate"."id"
  FROM "DepartmentMember" AS "candidate"
  WHERE "candidate"."userId" = "DepartmentMember"."userId"
  ORDER BY "candidate"."joinedAt" ASC, "candidate"."id" ASC
  LIMIT 1
);
