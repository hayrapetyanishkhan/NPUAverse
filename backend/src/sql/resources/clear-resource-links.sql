WITH old_groups AS (DELETE FROM resource_groups WHERE resource_id = $1),
old_urls AS (DELETE FROM resource_book_urls WHERE resource_id = $1)
DELETE FROM resource_files WHERE resource_id = $1;
