ALTER TABLE "person" ADD COLUMN "pin_wrong_tries" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "session" ADD COLUMN "locks_at" timestamp with time zone;