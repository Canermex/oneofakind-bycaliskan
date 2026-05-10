/*
  # Create ebay_tokens table

  ## Purpose
  Stores eBay OAuth user tokens so each app user can connect their personal eBay account.
  Once connected, API calls use the user's own eBay identity instead of the app-level token.

  ## New Tables

  ### ebay_tokens
  - `id` — primary key
  - `user_id` — references auth.users, one token per user
  - `access_token` — eBay short-lived access token (valid 2 hours)
  - `refresh_token` — eBay long-lived refresh token (valid 18 months)
  - `access_token_expires_at` — timestamp of access token expiry
  - `refresh_token_expires_at` — timestamp of refresh token expiry
  - `ebay_username` — eBay account username for display in UI
  - `connected_at` — when the user first connected
  - `updated_at` — last token refresh

  ## Security
  - RLS enabled
  - Only the owning user can read/insert/update/delete their own token row
*/

CREATE TABLE IF NOT EXISTS ebay_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  access_token text NOT NULL DEFAULT '',
  refresh_token text NOT NULL DEFAULT '',
  access_token_expires_at timestamptz NOT NULL DEFAULT now(),
  refresh_token_expires_at timestamptz NOT NULL DEFAULT now(),
  ebay_username text DEFAULT '',
  connected_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(user_id)
);

ALTER TABLE ebay_tokens ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can select own ebay token"
  ON ebay_tokens FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own ebay token"
  ON ebay_tokens FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own ebay token"
  ON ebay_tokens FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own ebay token"
  ON ebay_tokens FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_ebay_tokens_user_id ON ebay_tokens(user_id);
