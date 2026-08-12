-- Projects selected by the studio remain accessible while a paid subscription
-- is paused after an unsuccessful payment. The free-plan limit is enforced by
-- the application when this flag is updated.
ALTER TABLE "Project"
ADD COLUMN "isPriority" BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX "Project_studioId_isPriority_idx"
ON "Project"("studioId", "isPriority");
