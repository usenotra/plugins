-- CreateTable
CREATE TABLE "Site" (
    "id" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "externalId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "baseUrl" TEXT,
    "hosts" TEXT[],
    "adminHandle" TEXT,
    "accessToken" TEXT,
    "notraApiKey" TEXT,
    "organizationId" TEXT,
    "organizationName" TEXT,
    "projectId" TEXT,
    "projectName" TEXT,
    "webKey" TEXT,
    "trackerVersion" TEXT,
    "blogCollectionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Site_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ScanReport" (
    "id" TEXT NOT NULL,
    "siteId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "report" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ScanReport_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Site_platform_externalId_key" ON "Site"("platform", "externalId");

-- CreateIndex
CREATE INDEX "ScanReport_siteId_kind_createdAt_idx" ON "ScanReport"("siteId", "kind", "createdAt");

-- AddForeignKey
ALTER TABLE "ScanReport" ADD CONSTRAINT "ScanReport_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site"("id") ON DELETE CASCADE ON UPDATE CASCADE;
