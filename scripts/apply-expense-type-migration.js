const { createClient } = require('@supabase/supabase-js');

async function applyMigration() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    console.error('Missing Supabase environment variables');
    return;
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: false,
    },
  });

  try {
    console.log('Applying migration: Add expense_type column to expense_cashbook table...');

    // Add the expense_type column with default value
    const { error } = await supabase.rpc('alter_table_add_column_if_not_exists', {
      table_name: 'expense_cashbook',
      column_name: 'expense_type',
      column_definition: 'TEXT DEFAULT \'other\''
    });

    if (error) {
      // If RPC doesn't exist, try direct SQL
      console.log('Trying direct SQL approach...');
      const { error: sqlError } = await supabase
        .from('expense_cashbook')
        .select('id')
        .limit(1);

      if (!sqlError) {
        // Table exists, try to add column directly
        const { data, error: alterError } = await supabase
        .rpc('execute_sql', {
          sql_command: 'ALTER TABLE expense_cashbook ADD COLUMN IF NOT EXISTS expense_type TEXT DEFAULT \'other\''
        });

        if (alterError) {
          console.error('Error applying migration:', alterError);
          return;
        }
      } else {
        console.error('Error checking table existence:', sqlError);
        return;
      }
    }

    console.log('Migration applied successfully!');
  } catch (error) {
    console.error('Error applying migration:', error.message);
  }
}

// Execute the migration
applyMigration();