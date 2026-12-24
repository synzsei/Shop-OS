CREATE TABLE "device" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"store_id" uuid NOT NULL,
	"branch_id" uuid NOT NULL,
	"name" text NOT NULL,
	"prefix" text NOT NULL,
	"credential_hash" text NOT NULL,
	"registered_by" uuid NOT NULL,
	"registered_at" timestamp with time zone NOT NULL,
	CONSTRAINT "device_credentialHash_unique" UNIQUE("credential_hash"),
	CONSTRAINT "device_storeId_prefix_unique" UNIQUE("store_id","prefix")
);
--> statement-breakpoint
ALTER TABLE "device" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP INDEX "branch_store_id_index";--> statement-breakpoint
ALTER TABLE "device" ADD CONSTRAINT "device_registered_by_user_id_fk" FOREIGN KEY ("registered_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "branch" ADD CONSTRAINT "branch_storeId_id_unique" UNIQUE("store_id","id");--> statement-breakpoint
ALTER TABLE "device" ADD CONSTRAINT "device_branch_fk" FOREIGN KEY ("store_id","branch_id") REFERENCES "public"."branch"("store_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE POLICY "store_separation" ON "device" AS PERMISSIVE FOR ALL TO "shop_os_app" USING ("device"."store_id" = nullif(current_setting('app.store_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "own_device" ON "device" AS PERMISSIVE FOR SELECT TO "shop_os_app" USING (nullif(current_setting('app.store_id', true), '')::uuid is null and "device"."credential_hash" = nullif(current_setting('app.device_credential_hash', true), ''));