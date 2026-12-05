INSERT INTO quiz_questions (post_id, position, prompt, is_multiple) VALUES ($1,$2,$3,$4) RETURNING question_id
