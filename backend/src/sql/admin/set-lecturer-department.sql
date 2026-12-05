UPDATE lecturers SET department_id = $2 WHERE user_id = $1 RETURNING user_id;
