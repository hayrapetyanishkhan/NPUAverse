SELECT resource_file_id AS id, resource_id AS "resourceId", file_name AS name, file_url AS url
FROM resource_files WHERE resource_id = ANY($1)
ORDER BY resource_id, position
