SELECT resource_file_id AS id, file_name AS name, file_url AS url
FROM resource_files WHERE resource_id = $1 ORDER BY position;
