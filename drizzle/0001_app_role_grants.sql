-- The app's role gets only the rights it uses. Each later table grants its own, so that history tables can
-- leave out UPDATE and DELETE.
GRANT USAGE ON SCHEMA public TO shop_os_app;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "user", "account" TO shop_os_app;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON "session", "verification" TO shop_os_app;--> statement-breakpoint
GRANT SELECT, INSERT ON "store", "member", "branch" TO shop_os_app;
