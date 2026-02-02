#!/bin/bash
# Script to apply the expense_type migration

echo "Applying migration: Add expense_type column to expense_cashbook table..."

# This would typically connect to your database and run the SQL
# Since this is a template, you would adapt this to your specific setup
echo "ALTER TABLE expense_cashbook ADD COLUMN IF NOT EXISTS expense_type TEXT DEFAULT 'other';" > temp_migration.sql

echo "Migration script created. Please run this against your database:"
echo "psql -d your_database_name -f temp_migration.sql"
echo "Or execute the SQL manually in your database client."

rm temp_migration.sql