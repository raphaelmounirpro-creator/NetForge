CREATE TABLE "project_shares" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "recipient_key" VARCHAR(254) NOT NULL,
    CONSTRAINT "project_shares_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "project_shares_project_id_recipient_key_key" ON "project_shares"("project_id", "recipient_key");
CREATE INDEX "project_shares_recipient_key_idx" ON "project_shares"("recipient_key");
ALTER TABLE "project_shares" ADD CONSTRAINT "project_shares_project_id_fkey"
    FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
