CREATE TABLE IF NOT EXISTS rs_users(
 id TEXT PRIMARY KEY, username TEXT NOT NULL UNIQUE, email TEXT, google_id TEXT UNIQUE,
 password TEXT, role TEXT NOT NULL CHECK(role IN ('owner','admin','user')),
 depot TEXT NOT NULL, status TEXT NOT NULL, created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS rs_sessions(
 token TEXT PRIMARY KEY, uid TEXT NOT NULL, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS rs_settings(
 id INTEGER PRIMARY KEY, revision INTEGER NOT NULL, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS rs_records(
 id TEXT PRIMARY KEY, depot TEXT NOT NULL, uid TEXT NOT NULL, kind TEXT NOT NULL,
 name TEXT NOT NULL, route TEXT NOT NULL, created INTEGER NOT NULL, source TEXT, parts INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS rs_records_depot ON rs_records(depot,created);
CREATE TABLE IF NOT EXISTS rs_parts(
 record_id TEXT NOT NULL, part INTEGER NOT NULL, body TEXT NOT NULL, PRIMARY KEY(record_id,part));
CREATE TABLE IF NOT EXISTS rs_events(
 id INTEGER PRIMARY KEY, uid TEXT NOT NULL, depot TEXT NOT NULL, action TEXT NOT NULL, target TEXT, created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS rs_limits(
 ip TEXT PRIMARY KEY, attempts INTEGER NOT NULL, reset INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS rs_initial_directory AS SELECT * FROM rs_settings;
CREATE TABLE IF NOT EXISTS rs_initial_records AS SELECT * FROM rs_records;
CREATE TABLE IF NOT EXISTS rs_heads(id TEXT PRIMARY KEY, current TEXT NOT NULL, uid TEXT NOT NULL, depot TEXT NOT NULL, name TEXT NOT NULL, shared TEXT NOT NULL DEFAULT '', deleted INTEGER DEFAULT 0, rev INTEGER DEFAULT 1, updated INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS rs_versions(project TEXT,record TEXT PRIMARY KEY);
CREATE INDEX IF NOT EXISTS rs_history ON rs_versions(project);
INSERT OR IGNORE INTO rs_heads(id,current,uid,depot,name,updated) SELECT id,id,uid,depot,name,created FROM rs_records WHERE kind='project' AND source IS NULL;
INSERT OR IGNORE INTO rs_versions SELECT id,id FROM rs_heads;
CREATE TABLE IF NOT EXISTS rs_presence(project TEXT,uid TEXT,seen INTEGER,PRIMARY KEY(project,uid));
CREATE TABLE IF NOT EXISTS rs_stars(project TEXT,uid TEXT,PRIMARY KEY(project,uid));
CREATE TABLE IF NOT EXISTS rs_pdf(id INTEGER PRIMARY KEY,secret TEXT NOT NULL);

CREATE TABLE IF NOT EXISTS rs_central(subject TEXT PRIMARY KEY,uid TEXT NOT NULL UNIQUE);
CREATE TABLE IF NOT EXISTS rs_launch_used(digest TEXT PRIMARY KEY,expires INTEGER NOT NULL);

CREATE TABLE IF NOT EXISTS rs_migrations(name TEXT PRIMARY KEY);
UPDATE rs_users SET role='user' WHERE role!='user' AND id IN (SELECT uid FROM rs_central) AND NOT EXISTS (SELECT 1 FROM rs_migrations WHERE name='sso_local_roles');
INSERT OR IGNORE INTO rs_migrations VALUES('sso_local_roles');

CREATE TABLE IF NOT EXISTS rs_footers(uid TEXT,name TEXT,data TEXT,PRIMARY KEY(uid,name));

CREATE TABLE IF NOT EXISTS rs_project_exports(project TEXT, uid TEXT, created INTEGER, format TEXT, detail TEXT);
CREATE INDEX IF NOT EXISTS rs_export_project ON rs_project_exports(project,created);
CREATE TABLE IF NOT EXISTS rs_search(record TEXT PRIMARY KEY, keywords TEXT, linked INTEGER);

CREATE TABLE IF NOT EXISTS rs_hindi(scope TEXT,kind TEXT,english TEXT,hindi TEXT,code TEXT,pending INTEGER,updated INTEGER,PRIMARY KEY(scope,kind,english));
