SELECT post_id, file_url, file_type FROM post_attachments WHERE post_id = ANY($1) ORDER BY attachment_id
