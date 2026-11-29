CREATE TABLE "project_showcase" (
    "project_id" UUID NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "device_count" INTEGER NOT NULL,
    "link_count" INTEGER NOT NULL,
    CONSTRAINT "project_showcase_pkey" PRIMARY KEY ("project_id")
);
ALTER TABLE "project_showcase" ADD CONSTRAINT "project_showcase_project_id_fkey"
    FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
