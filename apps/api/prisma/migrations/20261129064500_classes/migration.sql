CREATE TABLE "classrooms" (
    "id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    CONSTRAINT "classrooms_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "classrooms_owner_id_idx" ON "classrooms"("owner_id");
ALTER TABLE "classrooms" ADD CONSTRAINT "classrooms_owner_id_fkey"
    FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "class_members" (
    "classroom_id" UUID NOT NULL,
    "email_key" VARCHAR(254) NOT NULL,
    "added_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "class_members_pkey" PRIMARY KEY ("classroom_id", "email_key")
);
CREATE INDEX "class_members_email_key_idx" ON "class_members"("email_key");
ALTER TABLE "class_members" ADD CONSTRAINT "class_members_classroom_id_fkey"
    FOREIGN KEY ("classroom_id") REFERENCES "classrooms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "class_assignments" (
    "classroom_id" UUID NOT NULL,
    "publication_id" UUID NOT NULL,
    "assigned_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "class_assignments_pkey" PRIMARY KEY ("classroom_id", "publication_id")
);
CREATE INDEX "class_assignments_publication_id_idx" ON "class_assignments"("publication_id");
ALTER TABLE "class_assignments" ADD CONSTRAINT "class_assignments_classroom_id_fkey"
    FOREIGN KEY ("classroom_id") REFERENCES "classrooms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "class_assignments" ADD CONSTRAINT "class_assignments_publication_id_fkey"
    FOREIGN KEY ("publication_id") REFERENCES "publications"("id") ON DELETE CASCADE ON UPDATE CASCADE;
