
-- ==========================================================
-- UYGONISH LEADERS ACADEMY - DATABASE SCHEMA (Refined)
-- ==========================================================

-- 1. CLEANUP (Use with caution)
DROP VIEW IF EXISTS group_performance_summary CASCADE;
DROP TABLE IF EXISTS audit_logs CASCADE;
DROP TABLE IF EXISTS submissions CASCADE;
DROP TABLE IF EXISTS homework_tasks CASCADE;
DROP TABLE IF EXISTS academy_users CASCADE;
DROP TABLE IF EXISTS groups CASCADE;
DROP TYPE IF EXISTS user_role CASCADE;
DROP TYPE IF EXISTS submission_status CASCADE;

-- 2. CUSTOM TYPES
CREATE TYPE user_role AS ENUM ('ADMIN', 'MENTOR', 'STUDENT');
CREATE TYPE submission_status AS ENUM ('NOT_SUBMITTED', 'SUBMITTED', 'APPROVED', 'REVISION', 'REJECTED');

-- 3. CORE TABLES
CREATE TABLE groups (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    mentor_id TEXT, -- To be linked via FK later to handle circular dep
    stream TEXT DEFAULT 'Leadership Core',
    start_date DATE DEFAULT CURRENT_DATE,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE academy_users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    phone TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    role user_role NOT NULL DEFAULT 'STUDENT',
    group_id TEXT REFERENCES groups(id) ON DELETE SET NULL,
    mentor_id TEXT REFERENCES academy_users(id) ON DELETE SET NULL,
    status TEXT DEFAULT 'active' CHECK (status IN ('active', 'blocked')),
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Circular FK for Mentor-Group assignment
ALTER TABLE groups ADD CONSTRAINT fk_mentor_user FOREIGN KEY (mentor_id) REFERENCES academy_users(id) ON DELETE SET NULL;

CREATE TABLE homework_tasks (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    group_id TEXT REFERENCES groups(id) ON DELETE CASCADE,
    day_number INTEGER NOT NULL,
    title TEXT NOT NULL,
    instruction TEXT NOT NULL,
    deadline TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(group_id, day_number)
);

CREATE TABLE submissions (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    user_id TEXT REFERENCES academy_users(id) ON DELETE CASCADE,
    task_id TEXT REFERENCES homework_tasks(id) ON DELETE CASCADE,
    content_text TEXT,
    status submission_status DEFAULT 'SUBMITTED',
    mentor_feedback TEXT,
    score INTEGER DEFAULT 0,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, task_id)
);

-- 4. RLS POLICIES (Simplified for Admin usage)
ALTER TABLE academy_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE homework_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE submissions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Full Access Policy" ON academy_users FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Full Access Policy" ON groups FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Full Access Policy" ON homework_tasks FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Full Access Policy" ON submissions FOR ALL USING (true) WITH CHECK (true);

-- 5. INITIAL SEEDING
INSERT INTO academy_users (id, name, phone, password, role, status)
VALUES ('admin_1', 'Academy HQ', '+998777776275', 'Jamshidbek2007:)', 'ADMIN', 'active');

INSERT INTO academy_users (id, name, phone, password, role, status)
VALUES ('m_1', 'Commander Sabir', '+998901112233', 'mentor123', 'MENTOR', 'active');

INSERT INTO groups (id, name, mentor_id)
VALUES ('ALPHA', 'Alpha Core', 'm_1');

INSERT INTO academy_users (id, name, phone, password, role, group_id, mentor_id)
VALUES ('s_1', 'Cadet Azamat', '+998904445566', 'student123', 'STUDENT', 'ALPHA', 'm_1');

INSERT INTO homework_tasks (group_id, day_number, title, instruction)
VALUES ('ALPHA', 1, 'Self-Mastery', 'Describe your morning routine for peak performance.');
