-- CreateTable
CREATE TABLE "RemovedChannel" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "sourceId" INTEGER NOT NULL,

    CONSTRAINT "RemovedChannel_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "RemovedChannel_userId_sourceId_key" ON "RemovedChannel"("userId", "sourceId");

-- AddForeignKey
ALTER TABLE "RemovedChannel" ADD CONSTRAINT "RemovedChannel_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RemovedChannel" ADD CONSTRAINT "RemovedChannel_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "Source"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

