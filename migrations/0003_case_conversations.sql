CREATE TABLE IF NOT EXISTS case_conversations (
  conversation_id TEXT PRIMARY KEY,
  case_id TEXT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
  public_sign_key TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_case_conversations_case_id
  ON case_conversations(case_id);
CREATE INDEX IF NOT EXISTS idx_case_conversations_case_key
  ON case_conversations(case_id, public_sign_key);

UPDATE cases
SET conversation_id = NULL
WHERE id LIKE 'seed-case-%';
