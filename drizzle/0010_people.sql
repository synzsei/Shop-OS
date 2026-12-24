CREATE TABLE "person" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"store_id" uuid NOT NULL,
	"user_id" uuid,
	"name" text,
	"pin_id" uuid,
	"pin_hash" text,
	"pin_round" integer DEFAULT 0 NOT NULL,
	"pin_locked_at" timestamp with time zone,
	"deactivated_at" timestamp with time zone,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "person_storeId_id_unique" UNIQUE("store_id","id"),
	CONSTRAINT "person_storeId_userId_unique" UNIQUE("store_id","user_id"),
	CONSTRAINT "person_only_cashier_named_here" CHECK (("person"."user_id" is null) = ("person"."name" is not null)),
	CONSTRAINT "person_pin_whole" CHECK (("person"."pin_id" is null) = ("person"."pin_hash" is null)),
	CONSTRAINT "person_cashier_has_pin" CHECK ("person"."user_id" is not null or "person"."pin_hash" is not null)
);
--> statement-breakpoint
ALTER TABLE "person" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "pin_event" (
	"id" uuid NOT NULL,
	"store_id" uuid NOT NULL,
	"person_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"device_id" uuid,
	"approved_by" uuid,
	"happened_at" timestamp with time zone NOT NULL,
	"arrived_at" timestamp with time zone NOT NULL,
	CONSTRAINT "pin_event_pk" PRIMARY KEY("store_id","id"),
	CONSTRAINT "pin_event_unlocked_by_someone" CHECK (("pin_event"."kind" = 'unlocked') = ("pin_event"."approved_by" is not null))
);
--> statement-breakpoint
ALTER TABLE "pin_event" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "sale" ADD COLUMN "sold_by" uuid;--> statement-breakpoint
ALTER TABLE "person" ADD CONSTRAINT "person_store_id_store_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."store"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "person" ADD CONSTRAINT "person_member_fk" FOREIGN KEY ("store_id","user_id") REFERENCES "public"."member"("store_id","user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pin_event" ADD CONSTRAINT "pin_event_person_fk" FOREIGN KEY ("store_id","person_id") REFERENCES "public"."person"("store_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pin_event" ADD CONSTRAINT "pin_event_device_fk" FOREIGN KEY ("store_id","device_id") REFERENCES "public"."device"("store_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pin_event" ADD CONSTRAINT "pin_event_approver_fk" FOREIGN KEY ("store_id","approved_by") REFERENCES "public"."person"("store_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "pin_event_store_id_person_id_index" ON "pin_event" USING btree ("store_id","person_id");--> statement-breakpoint
ALTER TABLE "sale" ADD CONSTRAINT "sale_seller_fk" FOREIGN KEY ("store_id","sold_by") REFERENCES "public"."person"("store_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE POLICY "store_separation" ON "person" AS PERMISSIVE FOR ALL TO "shop_os_app" USING ("person"."store_id" = nullif(current_setting('app.store_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "store_separation" ON "pin_event" AS PERMISSIVE FOR ALL TO "shop_os_app" USING ("pin_event"."store_id" = nullif(current_setting('app.store_id', true), '')::uuid);