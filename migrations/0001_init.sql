CREATE TABLE IF NOT EXISTS cases (
  id TEXT PRIMARY KEY,
  case_number TEXT NOT NULL,
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'whatsapp',
  judge_persona TEXT NOT NULL DEFAULT 'supreme',
  raw_correspondence TEXT,
  parsed_messages TEXT NOT NULL DEFAULT '[]',
  party_a_name TEXT NOT NULL DEFAULT 'Party A',
  party_b_name TEXT NOT NULL DEFAULT 'Party B',
  submitter_role TEXT NOT NULL DEFAULT 'Party A',
  image_data_url TEXT,
  image_caption TEXT,
  status TEXT NOT NULL DEFAULT 'deliberating',
  conversation_id TEXT,
  appeal_code TEXT UNIQUE NOT NULL,
  is_public INTEGER NOT NULL DEFAULT 1,
  verdict_winner TEXT,
  verdict_headline TEXT,
  fault_pct_a INTEGER,
  fault_pct_b INTEGER,
  verdict_reasoning TEXT,
  ordered_remedy TEXT,
  golden_quote TEXT,
  verdict_issued_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_cases_conversation_id ON cases(conversation_id);
CREATE INDEX IF NOT EXISTS idx_cases_appeal_code ON cases(appeal_code);
CREATE INDEX IF NOT EXISTS idx_cases_created_at ON cases(created_at DESC);

CREATE TABLE IF NOT EXISTS case_findings (
  id TEXT PRIMARY KEY,
  case_id TEXT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
  finding_type TEXT NOT NULL,
  attributed_to TEXT NOT NULL,
  statement TEXT NOT NULL,
  quote_or_proof TEXT,
  impact TEXT NOT NULL DEFAULT 'significant',
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_case_findings_case_id ON case_findings(case_id);

CREATE TABLE IF NOT EXISTS case_research (
  id TEXT PRIMARY KEY,
  case_id TEXT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
  query TEXT NOT NULL,
  fact_summary TEXT NOT NULL,
  source_title TEXT,
  source_url TEXT,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_case_research_case_id ON case_research(case_id);

CREATE TABLE IF NOT EXISTS case_exhibits (
  id TEXT PRIMARY KEY,
  case_id TEXT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
  exhibit_label TEXT NOT NULL,
  submitted_by TEXT NOT NULL,
  party_side TEXT NOT NULL DEFAULT 'Party A',
  kind TEXT NOT NULL DEFAULT 'whatsapp_log',
  title TEXT NOT NULL,
  content TEXT,
  image_url TEXT,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_case_exhibits_case_id ON case_exhibits(case_id);

CREATE TABLE IF NOT EXISTS case_participants (
  id TEXT PRIMARY KEY,
  case_id TEXT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'Petitioner',
  public_sign_key TEXT,
  joined_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_case_participants_case_id ON case_participants(case_id);
