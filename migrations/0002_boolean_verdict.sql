ALTER TABLE cases ADD COLUMN party_a_is_right INTEGER;

UPDATE cases
SET party_a_is_right = CASE
  WHEN verdict_winner IS NULL THEN NULL
  WHEN LOWER(verdict_winner) = LOWER(party_a_name) THEN 1
  ELSE 0
END,
fault_pct_a = NULL,
fault_pct_b = NULL;
