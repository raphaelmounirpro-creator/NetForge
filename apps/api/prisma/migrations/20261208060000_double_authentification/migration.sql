ALTER TABLE "users" ADD COLUMN "mfa_secret" TEXT, ADD COLUMN "mfa_last_step" INTEGER;
ALTER TABLE "sessions" ADD COLUMN "mfa_verified" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "mfa_challenges" (
    "token_hash" CHAR(64) PRIMARY KEY,
    "user_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "credentials_version" INTEGER NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL
);
CREATE INDEX "mfa_challenges_user_id_idx" ON "mfa_challenges"("user_id");
CREATE INDEX "mfa_challenges_expires_at_idx" ON "mfa_challenges"("expires_at");

CREATE TABLE "mfa_recovery_codes" (
    "user_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "code_hash" CHAR(64) NOT NULL,
    PRIMARY KEY ("user_id", "code_hash")
);
