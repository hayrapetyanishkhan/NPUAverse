update registration_challenges set attempts = attempts + 1 where email = $1
