SELECT post_id, score, total_questions, answers
FROM quiz_attempts WHERE post_id = ANY($1) AND user_id = $2;
