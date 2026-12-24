CREATE TABLE "price_change" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"store_id" uuid NOT NULL,
	"selling_unit_id" uuid NOT NULL,
	"old_price_centavos" integer NOT NULL,
	"new_price_centavos" integer NOT NULL,
	"changed_by" uuid NOT NULL,
	"changed_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "price_change" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "product" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"store_id" uuid NOT NULL,
	"name" text NOT NULL,
	"category" text,
	"cost_centavos" integer,
	"hidden_at" timestamp with time zone,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "product_storeId_id_unique" UNIQUE("store_id","id"),
	CONSTRAINT "product_cost_not_negative" CHECK ("product"."cost_centavos" >= 0)
);
--> statement-breakpoint
ALTER TABLE "product" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "selling_unit" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"store_id" uuid NOT NULL,
	"product_id" uuid NOT NULL,
	"size" integer NOT NULL,
	"price_centavos" integer NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "selling_unit_storeId_id_unique" UNIQUE("store_id","id"),
	CONSTRAINT "selling_unit_size_positive" CHECK ("selling_unit"."size" > 0),
	CONSTRAINT "selling_unit_price_not_negative" CHECK ("selling_unit"."price_centavos" >= 0)
);
--> statement-breakpoint
ALTER TABLE "selling_unit" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "price_change" ADD CONSTRAINT "price_change_changed_by_user_id_fk" FOREIGN KEY ("changed_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "price_change" ADD CONSTRAINT "price_change_selling_unit_fk" FOREIGN KEY ("store_id","selling_unit_id") REFERENCES "public"."selling_unit"("store_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product" ADD CONSTRAINT "product_store_id_store_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."store"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "selling_unit" ADD CONSTRAINT "selling_unit_product_fk" FOREIGN KEY ("store_id","product_id") REFERENCES "public"."product"("store_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "price_change_store_id_selling_unit_id_index" ON "price_change" USING btree ("store_id","selling_unit_id");--> statement-breakpoint
CREATE INDEX "selling_unit_store_id_product_id_index" ON "selling_unit" USING btree ("store_id","product_id");--> statement-breakpoint
CREATE POLICY "store_separation" ON "price_change" AS PERMISSIVE FOR ALL TO "shop_os_app" USING ("price_change"."store_id" = nullif(current_setting('app.store_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "store_separation" ON "product" AS PERMISSIVE FOR ALL TO "shop_os_app" USING ("product"."store_id" = nullif(current_setting('app.store_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "store_separation" ON "selling_unit" AS PERMISSIVE FOR ALL TO "shop_os_app" USING ("selling_unit"."store_id" = nullif(current_setting('app.store_id', true), '')::uuid);