SELECT message_id AS "messageId", emoji, count(*)::integer AS count,
       bool_or(user_id = $2) AS "reactedByMe"
FROM message_reactions
WHERE message_id = ANY($1)
GROUP BY message_id, emoji
ORDER BY emoji;
