-- No DELETE on any of these: a Product is hidden instead. Price changes are history, so no UPDATE either.
GRANT SELECT, INSERT, UPDATE ON "product", "selling_unit" TO shop_os_app;--> statement-breakpoint
GRANT SELECT, INSERT ON "price_change" TO shop_os_app;
