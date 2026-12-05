SELECT count(*)::integer AS likes FROM post_likes WHERE post_id = $1
