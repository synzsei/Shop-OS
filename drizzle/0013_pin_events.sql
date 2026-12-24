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
ALTER TABLE "pin_event" ADD CONSTRAINT "pin_event_person_fk" FOREIGN KEY ("store_id","person_id") REFERENCES "public"."person"("store_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pin_event" ADD CONSTRAINT "pin_event_device_fk" FOREIGN KEY ("store_id","device_id") REFERENCES "public"."device"("store_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pin_event" ADD CONSTRAINT "pin_event_approver_fk" FOREIGN KEY ("store_id","approved_by") REFERENCES "public"."person"("store_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "pin_event_store_id_person_id_index" ON "pin_event" USING btree ("store_id","person_id");--> statement-breakpoint
CREATE POLICY "store_separation" ON "pin_event" AS PERMISSIVE FOR ALL TO "shop_os_app" USING ("pin_event"."store_id" = nullif(current_setting('app.store_id', true), '')::uuid);