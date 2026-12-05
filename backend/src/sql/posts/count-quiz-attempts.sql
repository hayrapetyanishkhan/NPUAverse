SELECT post_id, count(*)::integer AS "participantCount"
FROM quiz_attempts
WHERE post_id = ANY($1)
GROUP BY post_id;
