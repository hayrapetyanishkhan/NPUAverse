SELECT count(*)::integer AS likes FROM comment_likes WHERE comment_id = $1
