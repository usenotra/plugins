-- AlterTable
ALTER TABLE "Shop" ADD COLUMN     "notraAccessToken" TEXT,
ADD COLUMN     "notraRefreshToken" TEXT,
ADD COLUMN     "notraTokenExpiresAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "NotraOAuthClient" (
    "redirectUri" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "NotraOAuthClient_pkey" PRIMARY KEY ("redirectUri")
);

