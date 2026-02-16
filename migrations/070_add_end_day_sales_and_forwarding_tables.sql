-- Add end_day_sales and store_forwarding_rules tables

-- Create end_day_sales table
CREATE TABLE IF NOT EXISTS end_day_sales (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES stores(id),
    user_id UUID NOT NULL REFERENCES profiles(id),
    date_submitted DATE NOT NULL,
    total_sales_amount NUMERIC(12,2) DEFAULT 0,
    total_transactions INT DEFAULT 0,
    cash_sales_amount NUMERIC(12,2) DEFAULT 0,
    credit_sales_amount NUMERIC(12,2) DEFAULT 0,
    bank_sales_amount NUMERIC(12,2) DEFAULT 0,
    sales_breakdown JSONB,
    notes TEXT,
    status VARCHAR(20) DEFAULT 'draft' CHECK (status IN ('draft', 'forwarded', 'received', 'reviewed')),
    forwarded_to_store_id UUID REFERENCES stores(id),
    submitted_at TIMESTAMPTZ DEFAULT NOW(),
    reviewed_at TIMESTAMPTZ,
    reviewed_by UUID REFERENCES profiles(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create store_forwarding_rules table
CREATE TABLE IF NOT EXISTS store_forwarding_rules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    source_store_id UUID NOT NULL REFERENCES stores(id),
    destination_store_id UUID NOT NULL REFERENCES stores(id),
    created_by UUID NOT NULL REFERENCES profiles(id),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_end_day_sales_store_id ON end_day_sales(store_id);
CREATE INDEX IF NOT EXISTS idx_end_day_sales_date_submitted ON end_day_sales(date_submitted);
CREATE INDEX IF NOT EXISTS idx_end_day_sales_status ON end_day_sales(status);
CREATE INDEX IF NOT EXISTS idx_end_day_sales_forwarded_to ON end_day_sales(forwarded_to_store_id);
CREATE INDEX IF NOT EXISTS idx_store_forwarding_rules_source ON store_forwarding_rules(source_store_id);
CREATE INDEX IF NOT EXISTS idx_store_forwarding_rules_destination ON store_forwarding_rules(destination_store_id);
CREATE INDEX IF NOT EXISTS idx_store_forwarding_rules_active ON store_forwarding_rules(is_active);

-- Enable Row Level Security
ALTER TABLE end_day_sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE store_forwarding_rules ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for end_day_sales
-- Admin can access all records
CREATE POLICY "Allow admin full access to end_day_sales" ON end_day_sales
FOR ALL TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM profiles
        WHERE profiles.id = auth.uid()
        AND profiles.role = 'admin'
    )
);

-- Store users can access their own store's records and received records
CREATE POLICY "Allow store users access to their store's end_day_sales" ON end_day_sales
FOR ALL TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM profiles
        WHERE profiles.id = auth.uid()
        AND (
            profiles.store_id = end_day_sales.store_id
            OR profiles.store_id = end_day_sales.forwarded_to_store_id
        )
        AND COALESCE(profiles.role, 'store_user') != 'admin'
    )
);

-- Create RLS policies for store_forwarding_rules
-- Admin can manage all rules
CREATE POLICY "Allow admin full access to store_forwarding_rules" ON store_forwarding_rules
FOR ALL TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM profiles
        WHERE profiles.id = auth.uid()
        AND profiles.role = 'admin'
    )
);

-- Trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_end_day_sales_updated_at 
    BEFORE UPDATE ON end_day_sales 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_store_forwarding_rules_updated_at 
    BEFORE UPDATE ON store_forwarding_rules 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();