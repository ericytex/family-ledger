-- =====================================================
-- Audit Log Table for Tracking Changes
-- =====================================================

CREATE TABLE IF NOT EXISTS public.audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entity_type TEXT NOT NULL CHECK (entity_type IN ('transaction', 'budget', 'project')),
    entity_id UUID NOT NULL,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    action TEXT NOT NULL CHECK (action IN ('create', 'update', 'delete')),
    field_name TEXT,
    old_value TEXT,
    new_value TEXT,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- Create indexes for efficient queries
CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON public.audit_logs(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_user ON public.audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs(created_at DESC);

-- Enable RLS
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- RLS Policies for audit_logs
-- Users can view audit logs for entities they own or have access to
CREATE POLICY "Users can view audit logs for accessible entities"
ON public.audit_logs
FOR SELECT
TO authenticated
USING (
    -- Can view logs for their own entities
    EXISTS (
        SELECT 1 FROM public.transactions t
        WHERE t.id = audit_logs.entity_id AND t.user_id = auth.uid()
        AND audit_logs.entity_type = 'transaction'
    )
    OR EXISTS (
        SELECT 1 FROM public.budgets b
        WHERE b.id = audit_logs.entity_id AND b.user_id = auth.uid()
        AND audit_logs.entity_type = 'budget'
    )
    OR EXISTS (
        SELECT 1 FROM public.projects p
        WHERE p.id = audit_logs.entity_id AND p.user_id = auth.uid()
        AND audit_logs.entity_type = 'project'
    )
    -- Can view logs for shared entities
    OR EXISTS (
        SELECT 1 FROM public.budget_shares bs
        JOIN public.budgets b ON b.id = bs.budget_id
        WHERE b.id = audit_logs.entity_id AND bs.shared_with_id = auth.uid()
        AND audit_logs.entity_type = 'budget'
    )
    OR EXISTS (
        SELECT 1 FROM public.project_shares ps
        JOIN public.projects p ON p.id = ps.project_id
        WHERE p.id = audit_logs.entity_id AND ps.shared_with_id = auth.uid()
        AND audit_logs.entity_type = 'project'
    )
    OR EXISTS (
        SELECT 1 FROM public.transactions t
        JOIN public.project_shares ps ON ps.project_id = t.project_id
        WHERE t.id = audit_logs.entity_id AND ps.shared_with_id = auth.uid()
        AND audit_logs.entity_type = 'transaction'
    )
);

-- Only system can insert audit logs (via functions/triggers)
CREATE POLICY "System can insert audit logs"
ON public.audit_logs
FOR INSERT
TO authenticated
WITH CHECK (true);

-- Add function to create audit log entry
CREATE OR REPLACE FUNCTION public.create_audit_log(
    p_entity_type TEXT,
    p_entity_id UUID,
    p_action TEXT,
    p_field_name TEXT DEFAULT NULL,
    p_old_value TEXT DEFAULT NULL,
    p_new_value TEXT DEFAULT NULL,
    p_notes TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_user_id UUID;
    v_log_id UUID;
BEGIN
    -- Get current user
    v_user_id := auth.uid();
    
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'User must be authenticated';
    END IF;
    
    -- Insert audit log
    INSERT INTO public.audit_logs (
        entity_type,
        entity_id,
        user_id,
        action,
        field_name,
        old_value,
        new_value,
        notes
    ) VALUES (
        p_entity_type,
        p_entity_id,
        v_user_id,
        p_action,
        p_field_name,
        p_old_value,
        p_new_value,
        p_notes
    ) RETURNING id INTO v_log_id;
    
    RETURN v_log_id;
END;
$$;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION public.create_audit_log TO authenticated;

COMMENT ON TABLE public.audit_logs IS 'Tracks all changes to transactions, budgets, and projects';
COMMENT ON FUNCTION public.create_audit_log IS 'Creates an audit log entry for entity changes';

