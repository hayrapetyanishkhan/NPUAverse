SELECT question_id, post_id, prompt, is_multiple FROM quiz_questions WHERE post_id = ANY($1) ORDER BY position
