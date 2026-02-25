import { dataClient, getDataMode } from './dataClient';

console.log('🔌 Database mode: PostgreSQL');

// Export unified clients
export const supabase = dataClient;
export const supabaseAdmin = dataClient;

export const isSupabaseAvailable = (): boolean => {
  return true;
};

export const testSupabaseConnection = async (): Promise<boolean> => {
  try {
    console.log('🔍 Testing database connection...');
    await supabase.from('employees').select('count', { count: 'exact', head: true });
    console.log('✅ Database connection test successful');
    return true;
  } catch (error: any) {
    const errorMessage = error.message?.toLowerCase() || '';
    if (errorMessage.includes('permission') || errorMessage.includes('42P01')) {
      console.log('✅ Database connected');
      return true;
    }
    console.log('❌ Database connection test failed:', error.message);
    return false;
  }
};

export const getEffectiveClient = () => {
  return supabase;
};

export const checkTableExists = async (tableName: string): Promise<boolean> => {
  try {
    await supabase
      .from(tableName)
      .select('*', { count: 'exact', head: true })
      .limit(0);
    return true;
  } catch (error: any) {
    return error.code !== '42P01';
  }
};

// Re-export legacy functions for backward compatibility
export const getClient = () => supabase;
export const getAnonClient = () => supabase;
export const getServiceClient = () => supabaseAdmin;
export const isServiceClientAvailable = () => !!supabaseAdmin;

export type DatabaseClient = typeof supabase;
