-- COPY AND RUN THIS EXACT SQL IN SUPABASE DASHBOARD
-- URL: https://supabase.com/dashboard/project/fbxpnvaughtzrdnhybdy/sql/new

-- Allow anonymous users to INSERT employees
CREATE POLICY "anon_insert_employees"
  ON public.employees
  FOR INSERT
  TO anon
  WITH CHECK (true);

-- Allow anonymous users to UPDATE employees
CREATE POLICY "anon_update_employees"
  ON public.employees
  FOR UPDATE
  TO anon
  USING (true)
  WITH CHECK (true);

-- Allow anonymous users to DELETE employees
CREATE POLICY "anon_delete_employees"
  ON public.employees
  FOR DELETE
  TO anon
  USING (true);

-- Allow anonymous users to INSERT workstations
CREATE POLICY "anon_insert_workstations"
  ON public.workstations
  FOR INSERT
  TO anon
  WITH CHECK (true);

-- Allow anonymous users to UPDATE workstations
CREATE POLICY "anon_update_workstations"
  ON public.workstations
  FOR UPDATE
  TO anon
  USING (true)
  WITH CHECK (true);

-- Allow anonymous users to DELETE workstations
CREATE POLICY "anon_delete_workstations"
  ON public.workstations
  FOR DELETE
  TO anon
  USING (true);
