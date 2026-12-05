CREATE TABLE "AdminLoginAttempt" (
  "ipHash" TEXT NOT NULL PRIMARY KEY,
  "failures" INTEGER NOT NULL DEFAULT 0,
  "windowStartedAt" DATETIME NOT NULL,
  "updatedAt" DATETIME NOT NULL
);
