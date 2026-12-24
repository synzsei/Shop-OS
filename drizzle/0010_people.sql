CREATE TABLE "person" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"store_id" uuid NOT NULL,
	"user_id" uuid,
	"name" text,
	"pin_hash" text,
	"pin_round" integer DEFAULT 0 NOT NULL,
	"pin_locked_at" timestamp with time zone,
	"deactivated_at" timestamp with time zone,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "person_storeId_id_unique" UNIQUE("store_id","id"),
	CONSTRAINT "person_storeId_userId_unique" UNIQUE("store_id","user_id"),
	CONSTRAINT "person_only_cashier_named_here" CHECK (("person"."user_id" is null) = ("person"."name" is not null)),
	CONSTRAINT "person_cashier_has_pin" CHECK ("person"."user_id" is not null or "person"."pin_hash" is not null)
);
--> statement-breakpoint
ALTER TABLE "person" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "person" ADD CONSTRAINT "person_store_id_store_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."store"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "person" ADD CONSTRAINT "person_member_fk" FOREIGN KEY ("store_id","user_id") REFERENCES "public"."member"("store_id","user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE POLICY "store_separation" ON "person" AS PERMISSIVE FOR ALL TO "shop_os_app" USING ("person"."store_id" = nullif(current_setting('app.store_id', true), '')::uuid);