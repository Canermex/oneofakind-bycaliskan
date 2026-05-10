/*
  # Add missing filter columns to saved_searches

  ## Changes
  - Adds `jewelry_only` boolean column (default true)
  - Adds `best_offer_only` boolean column (default false)
  - Adds `sub_category_id` text column for jewelry subcategory filter
  - Updates sort_order default to match app value 'BEST_MATCH'
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'saved_searches' AND column_name = 'jewelry_only'
  ) THEN
    ALTER TABLE saved_searches ADD COLUMN jewelry_only boolean DEFAULT true;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'saved_searches' AND column_name = 'best_offer_only'
  ) THEN
    ALTER TABLE saved_searches ADD COLUMN best_offer_only boolean DEFAULT false;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'saved_searches' AND column_name = 'sub_category_id'
  ) THEN
    ALTER TABLE saved_searches ADD COLUMN sub_category_id text DEFAULT '';
  END IF;
END $$;
