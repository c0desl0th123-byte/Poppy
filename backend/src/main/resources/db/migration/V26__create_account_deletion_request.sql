CREATE TABLE IF NOT EXISTS public.account_deletion_request
(
    firebase_uid character varying(128) PRIMARY KEY,
    requested_at timestamp with time zone NOT NULL,
    scheduled_for timestamp with time zone NOT NULL,
    status character varying(16) NOT NULL DEFAULT 'PENDING',
    attempt_count integer NOT NULL DEFAULT 0,
    retry_after timestamp with time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
    processing_started_at timestamp with time zone,
    CONSTRAINT account_deletion_request_status_check
        CHECK (status IN ('PENDING', 'PROCESSING')),
    CONSTRAINT account_deletion_request_scheduled_after_request_check
        CHECK (scheduled_for > requested_at)
);

CREATE INDEX IF NOT EXISTS idx_account_deletion_request_due
    ON public.account_deletion_request (scheduled_for, retry_after)
    WHERE status IN ('PENDING', 'PROCESSING');
