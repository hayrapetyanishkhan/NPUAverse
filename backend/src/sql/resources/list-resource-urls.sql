SELECT resource_id AS "resourceId", book_url AS url
FROM resource_book_urls WHERE resource_id = ANY($1)
ORDER BY resource_id, position
