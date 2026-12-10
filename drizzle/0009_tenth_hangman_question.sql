INSERT INTO "hangman_questions" ("clue", "answer", "active", "created_at", "updated_at")
SELECT
  'Qual é o maior planeta do Sistema Solar?',
  'JÚPITER',
  true,
  (EXTRACT(EPOCH FROM clock_timestamp()) * 1000)::bigint,
  (EXTRACT(EPOCH FROM clock_timestamp()) * 1000)::bigint
WHERE NOT EXISTS (
  SELECT 1
  FROM "hangman_questions"
  WHERE UPPER("answer") = 'JÚPITER'
);
