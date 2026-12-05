SELECT o.option_id, o.question_id, o.label, o.is_correct
FROM quiz_options o JOIN quiz_questions q ON q.question_id = o.question_id
WHERE q.post_id = ANY($1) ORDER BY o.position;
