/*
  # eBay Buying Manager Schema

  ## Overview
  Creates tables for managing eBay buying process and inventory tracking.

  ## New Tables

  ### watchlist
  - Items saved from eBay search that you're watching or considering buying
  - Stores eBay item ID, title, price, image, URL, condition, seller info
  - Status: watching | purchased | passed

  ### purchases
  - Record of items you've actually bought on eBay
  - Links to watchlist item if applicable
  - Tracks order ID, purchase price, shipping cost, total paid

  ### inventory
  - Items received and added to your physical inventory
  - Links to purchase record
  - Tracks condition on receipt, storage location, notes, resell price

  ### saved_searches
  - Saved eBay search queries for quick re-running
  - Stores keywords, category, filters

  ## Security
  - RLS enabled on all tables
  - All policies restricted to authenticated users
  - Users can only access their own data
*/

-- Watchlist table
CREATE TABLE IF NOT EXISTS watchlist (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  ebay_item_id text NOT NULL,
  title text NOT NULL,
  price numeric(10,2) DEFAULT 0,
  currency text DEFAULT 'USD',
  image_url text DEFAULT '',
  item_url text DEFAULT '',
  condition text DEFAULT '',
  seller text DEFAULT '',
  seller_feedback numeric(5,1) DEFAULT 0,
  category text DEFAULT '',
  status text DEFAULT 'watching',
  notes text DEFAULT '',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE watchlist ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can select own watchlist"
  ON watchlist FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own watchlist"
  ON watchlist FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own watchlist"
  ON watchlist FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own watchlist"
  ON watchlist FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Purchases table
CREATE TABLE IF NOT EXISTS purchases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  watchlist_id uuid REFERENCES watchlist(id) ON DELETE SET NULL,
  ebay_item_id text NOT NULL,
  ebay_order_id text DEFAULT '',
  title text NOT NULL,
  purchase_price numeric(10,2) NOT NULL DEFAULT 0,
  shipping_cost numeric(10,2) DEFAULT 0,
  tax numeric(10,2) DEFAULT 0,
  total_paid numeric(10,2) GENERATED ALWAYS AS (purchase_price + shipping_cost + tax) STORED,
  currency text DEFAULT 'USD',
  image_url text DEFAULT '',
  seller text DEFAULT '',
  condition text DEFAULT '',
  purchase_date date DEFAULT CURRENT_DATE,
  expected_delivery date,
  status text DEFAULT 'ordered',
  notes text DEFAULT '',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE purchases ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can select own purchases"
  ON purchases FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own purchases"
  ON purchases FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own purchases"
  ON purchases FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own purchases"
  ON purchases FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Inventory table
CREATE TABLE IF NOT EXISTS inventory (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  purchase_id uuid REFERENCES purchases(id) ON DELETE SET NULL,
  title text NOT NULL,
  ebay_item_id text DEFAULT '',
  cost_basis numeric(10,2) DEFAULT 0,
  estimated_value numeric(10,2) DEFAULT 0,
  condition_received text DEFAULT 'as_described',
  condition_notes text DEFAULT '',
  storage_location text DEFAULT '',
  category text DEFAULT '',
  sku text DEFAULT '',
  quantity integer DEFAULT 1,
  status text DEFAULT 'in_stock',
  image_url text DEFAULT '',
  notes text DEFAULT '',
  received_date date DEFAULT CURRENT_DATE,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE inventory ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can select own inventory"
  ON inventory FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own inventory"
  ON inventory FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own inventory"
  ON inventory FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own inventory"
  ON inventory FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Saved searches table
CREATE TABLE IF NOT EXISTS saved_searches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  keywords text NOT NULL,
  category_id text DEFAULT '',
  min_price numeric(10,2),
  max_price numeric(10,2),
  condition text DEFAULT 'all',
  sort_order text DEFAULT 'Best Match',
  created_at timestamptz DEFAULT now()
);

ALTER TABLE saved_searches ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can select own saved searches"
  ON saved_searches FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own saved searches"
  ON saved_searches FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own saved searches"
  ON saved_searches FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own saved searches"
  ON saved_searches FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_watchlist_user_id ON watchlist(user_id);
CREATE INDEX IF NOT EXISTS idx_watchlist_status ON watchlist(status);
CREATE INDEX IF NOT EXISTS idx_purchases_user_id ON purchases(user_id);
CREATE INDEX IF NOT EXISTS idx_purchases_status ON purchases(status);
CREATE INDEX IF NOT EXISTS idx_inventory_user_id ON inventory(user_id);
CREATE INDEX IF NOT EXISTS idx_inventory_status ON inventory(status);
CREATE INDEX IF NOT EXISTS idx_saved_searches_user_id ON saved_searches(user_id);
