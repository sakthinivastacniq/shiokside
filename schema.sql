CREATE SCHEMA IF NOT EXISTS source_data;
CREATE TABLE IF NOT EXISTS source_data.directory_records (
 source_key text NOT NULL CHECK(source_key IN ('nea','osm')), external_id text NOT NULL,
 name text NOT NULL, venue_type text NOT NULL, latitude double precision NOT NULL CHECK(latitude BETWEEN -90 AND 90),
 longitude double precision NOT NULL CHECK(longitude BETWEEN -180 AND 180),
 address text, source_url text NOT NULL, attributes jsonb NOT NULL DEFAULT '{}'::jsonb,
 last_seen_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(source_key,external_id)
);
CREATE INDEX IF NOT EXISTS directory_coords_idx ON source_data.directory_records(latitude,longitude);
CREATE TABLE IF NOT EXISTS source_data.import_runs (
 source_key text PRIMARY KEY, imported_at timestamptz NOT NULL, record_count integer NOT NULL CHECK(record_count>=0)
);
CREATE TABLE IF NOT EXISTS app_users (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), display_name text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS venues (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), parent_venue_id uuid REFERENCES venues(id),
 name text NOT NULL, venue_type text NOT NULL CHECK(venue_type IN ('hawker_centre','stall','restaurant','cafe','food_court','bakery','other')),
 address text, unit_number text, latitude double precision, longitude double precision, google_place_id text UNIQUE,
 source_key text, source_external_id text, ownership_status text NOT NULL DEFAULT 'unclaimed'
 CHECK(ownership_status IN ('unclaimed','pending','verified')), created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(), UNIQUE(source_key,source_external_id),
 FOREIGN KEY(source_key,source_external_id) REFERENCES source_data.directory_records(source_key,external_id)
);
CREATE TABLE IF NOT EXISTS dishes (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), venue_id uuid NOT NULL REFERENCES venues(id), name text NOT NULL,
 cuisine text, description text, price_sgd numeric(10,2) CHECK(price_sgd>=0),
 calories_estimate integer CHECK(calories_estimate>=0), nutrition_source text,
 availability text NOT NULL DEFAULT 'unknown', updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS venue_facts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), venue_id uuid NOT NULL REFERENCES venues(id),
 fact_key text NOT NULL, fact_value jsonb NOT NULL, source_type text NOT NULL,
 source_url text, observed_at timestamptz NOT NULL DEFAULT now(), verified_at timestamptz,
 UNIQUE(venue_id,fact_key,source_type)
);
CREATE TABLE IF NOT EXISTS reviews (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), venue_id uuid NOT NULL REFERENCES venues(id),
 dish_id uuid REFERENCES dishes(id), author_id uuid NOT NULL REFERENCES app_users(id), body text NOT NULL,
 price_paid numeric(10,2) CHECK(price_paid>=0), calories_estimate integer CHECK(calories_estimate>=0),
 visited_on date, visit_verified boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now(),
 moderation_status text NOT NULL DEFAULT 'pending' CHECK(moderation_status IN ('pending','published','hidden'))
);
CREATE TABLE IF NOT EXISTS review_ratings (
 review_id uuid REFERENCES reviews(id) ON DELETE CASCADE, criterion text NOT NULL
 CHECK(criterion IN ('taste','value','portion','service','cleanliness','location','queue','ambience')),
 score smallint NOT NULL CHECK(score BETWEEN 1 AND 5), PRIMARY KEY(review_id,criterion)
);
CREATE TABLE IF NOT EXISTS review_votes (
 review_id uuid REFERENCES reviews(id) ON DELETE CASCADE, user_id uuid REFERENCES app_users(id),
 vote smallint NOT NULL CHECK(vote IN (-1,1)), PRIMARY KEY(review_id,user_id)
);
CREATE TABLE IF NOT EXISTS reviewer_points_ledger (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES app_users(id),
 amount integer NOT NULL, reason text NOT NULL, event_key text UNIQUE NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS venue_follows (
 user_id uuid REFERENCES app_users(id), venue_id uuid REFERENCES venues(id), created_at timestamptz DEFAULT now(), PRIMARY KEY(user_id,venue_id)
);
CREATE TABLE IF NOT EXISTS venue_saves (
 user_id uuid REFERENCES app_users(id), venue_id uuid REFERENCES venues(id), created_at timestamptz DEFAULT now(), PRIMARY KEY(user_id,venue_id)
);
CREATE TABLE IF NOT EXISTS business_claims (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), venue_id uuid NOT NULL REFERENCES venues(id), applicant_id uuid NOT NULL REFERENCES app_users(id),
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS merchant_members (
 venue_id uuid REFERENCES venues(id), user_id uuid REFERENCES app_users(id), role text NOT NULL CHECK(role IN ('owner','manager','staff')), PRIMARY KEY(venue_id,user_id)
);
CREATE TABLE IF NOT EXISTS loyalty_programmes (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), venue_id uuid NOT NULL REFERENCES venues(id), name text NOT NULL,
 programme_type text NOT NULL CHECK(programme_type IN ('stamps','points','challenge')), rules jsonb NOT NULL DEFAULT '{}'::jsonb, active boolean DEFAULT false
);
CREATE TABLE IF NOT EXISTS loyalty_accounts (
 programme_id uuid REFERENCES loyalty_programmes(id), user_id uuid REFERENCES app_users(id), PRIMARY KEY(programme_id,user_id)
);
CREATE TABLE IF NOT EXISTS loyalty_ledger (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), programme_id uuid NOT NULL, user_id uuid NOT NULL,
 amount integer NOT NULL, event_key text UNIQUE NOT NULL, created_at timestamptz DEFAULT now(),
 FOREIGN KEY(programme_id,user_id) REFERENCES loyalty_accounts(programme_id,user_id)
);

-- Account credentials are separate from public profiles.
CREATE TABLE IF NOT EXISTS account_credentials (
 user_id uuid PRIMARY KEY REFERENCES app_users(id) ON DELETE CASCADE,
 username text UNIQUE NOT NULL CHECK(username ~ '^[a-z0-9_]{3,32}$'),
 password_hash text NOT NULL
);
CREATE TABLE IF NOT EXISTS account_sessions (
 token_hash text PRIMARY KEY, user_id uuid NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
 expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_expiry_idx ON account_sessions(expires_at);
CREATE TABLE IF NOT EXISTS dish_suggestions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), venue_id uuid NOT NULL REFERENCES venues(id),
 author_id uuid NOT NULL REFERENCES app_users(id), name text NOT NULL,
 price_sgd numeric(10,2) CHECK(price_sgd>=0), description text,
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS reviews_venue_idx ON reviews(venue_id,moderation_status,created_at DESC);
CREATE INDEX IF NOT EXISTS dishes_venue_idx ON dishes(venue_id);
CREATE INDEX IF NOT EXISTS venues_parent_idx ON venues(parent_venue_id);
CREATE INDEX IF NOT EXISTS venue_saves_user_idx ON venue_saves(user_id);
CREATE INDEX IF NOT EXISTS venue_follows_user_idx ON venue_follows(user_id);
-- Existing mapped venues are backfilled idempotently, retaining original provenance.
INSERT INTO venues(name,venue_type,address,latitude,longitude,source_key,source_external_id)
SELECT name,CASE venue_type WHEN 'Restaurant' THEN 'restaurant' WHEN 'Café' THEN 'cafe' WHEN 'Food court' THEN 'food_court' WHEN 'Bakery' THEN 'bakery' WHEN 'Hawker centre' THEN 'hawker_centre' ELSE 'other' END,address,latitude,longitude,source_key,external_id
FROM source_data.directory_records
ON CONFLICT(source_key,source_external_id) DO NOTHING;

ALTER TABLE source_data.directory_records DROP CONSTRAINT IF EXISTS directory_records_source_key_check;
ALTER TABLE source_data.directory_records ADD CONSTRAINT directory_records_source_key_check CHECK(source_key IN ('nea','osm','mall','hawker','hpb'));
ALTER TABLE source_data.directory_records ALTER COLUMN latitude DROP NOT NULL;
ALTER TABLE source_data.directory_records ALTER COLUMN longitude DROP NOT NULL;
