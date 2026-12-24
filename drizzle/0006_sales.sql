CREATE TABLE "sale" (
	"id" uuid NOT NULL,
	"store_id" uuid NOT NULL,
	"branch_id" uuid NOT NULL,
	"device_id" uuid NOT NULL,
	"shift_id" uuid NOT NULL,
	"number" integer NOT NULL,
	"sold_at" timestamp with time zone NOT NULL,
	"arrived_at" timestamp with time zone NOT NULL,
	"total_centavos" integer NOT NULL,
	"cash_received_centavos" integer NOT NULL,
	CONSTRAINT "sale_pk" PRIMARY KEY("store_id","id")
);
--> statement-breakpoint
ALTER TABLE "sale" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "sale_line" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"store_id" uuid NOT NULL,
	"sale_id" uuid NOT NULL,
	"place" integer NOT NULL,
	"selling_unit_id" uuid NOT NULL,
	"quantity" integer NOT NULL,
	"price_centavos" integer NOT NULL,
	"amount_centavos" integer NOT NULL,
	CONSTRAINT "sale_line_storeId_saleId_place_unique" UNIQUE("store_id","sale_id","place"),
	CONSTRAINT "sale_line_quantity_positive" CHECK ("sale_line"."quantity" > 0)
);
--> statement-breakpoint
ALTER TABLE "sale_line" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "shift" (
	"id" uuid NOT NULL,
	"store_id" uuid NOT NULL,
	"branch_id" uuid NOT NULL,
	"device_id" uuid NOT NULL,
	"opened_at" timestamp with time zone NOT NULL,
	"arrived_at" timestamp with time zone NOT NULL,
	CONSTRAINT "shift_pk" PRIMARY KEY("store_id","device_id","id")
);
--> statement-breakpoint
ALTER TABLE "shift" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "device" ADD CONSTRAINT "device_storeId_id_unique" UNIQUE("store_id","id");--> statement-breakpoint
ALTER TABLE "sale" ADD CONSTRAINT "sale_branch_fk" FOREIGN KEY ("store_id","branch_id") REFERENCES "public"."branch"("store_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sale" ADD CONSTRAINT "sale_shift_fk" FOREIGN KEY ("store_id","device_id","shift_id") REFERENCES "public"."shift"("store_id","device_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sale_line" ADD CONSTRAINT "sale_line_sale_fk" FOREIGN KEY ("store_id","sale_id") REFERENCES "public"."sale"("store_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sale_line" ADD CONSTRAINT "sale_line_selling_unit_fk" FOREIGN KEY ("store_id","selling_unit_id") REFERENCES "public"."selling_unit"("store_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shift" ADD CONSTRAINT "shift_branch_fk" FOREIGN KEY ("store_id","branch_id") REFERENCES "public"."branch"("store_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shift" ADD CONSTRAINT "shift_device_fk" FOREIGN KEY ("store_id","device_id") REFERENCES "public"."device"("store_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "sale_store_id_sold_at_index" ON "sale" USING btree ("store_id","sold_at");--> statement-breakpoint
CREATE INDEX "sale_store_id_device_id_number_index" ON "sale" USING btree ("store_id","device_id","number");--> statement-breakpoint
CREATE POLICY "store_separation" ON "sale" AS PERMISSIVE FOR ALL TO "shop_os_app" USING ("sale"."store_id" = nullif(current_setting('app.store_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "store_separation" ON "sale_line" AS PERMISSIVE FOR ALL TO "shop_os_app" USING ("sale_line"."store_id" = nullif(current_setting('app.store_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "store_separation" ON "shift" AS PERMISSIVE FOR ALL TO "shop_os_app" USING ("shift"."store_id" = nullif(current_setting('app.store_id', true), '')::uuid);