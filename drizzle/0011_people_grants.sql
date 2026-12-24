-- No DELETE: a person is deactivated instead, so that what they did still shows who did it.
GRANT SELECT, INSERT, UPDATE ON "person" TO shop_os_app;--> statement-breakpoint
-- History: no UPDATE and no DELETE.
GRANT SELECT, INSERT ON "pin_event" TO shop_os_app;--> statement-breakpoint
-- Everyone who already belongs to a Store can act at its Devices too.
INSERT INTO "person" ("store_id", "user_id", "created_at") SELECT "store_id", "user_id", "created_at" FROM "member";
