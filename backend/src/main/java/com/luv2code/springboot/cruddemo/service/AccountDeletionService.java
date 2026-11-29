package com.luv2code.springboot.cruddemo.service;

import com.luv2code.springboot.cruddemo.dto.AccountDeletionStatusResponse;
import org.springframework.http.HttpStatus;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.ExecutionException;

@Service
public class AccountDeletionService {
    private static final Logger logger = LoggerFactory.getLogger(AccountDeletionService.class);

    private final JdbcTemplate jdbcTemplate;
    private final FirebaseAdminService firebaseAdminService;
    private final AccountDeletionDataService accountDeletionDataService;

    public AccountDeletionService(
            JdbcTemplate jdbcTemplate,
            FirebaseAdminService firebaseAdminService,
            AccountDeletionDataService accountDeletionDataService
    ) {
        this.jdbcTemplate = jdbcTemplate;
        this.firebaseAdminService = firebaseAdminService;
        this.accountDeletionDataService = accountDeletionDataService;
    }

    public AccountDeletionStatusResponse getStatus(String firebaseUid) {
        return findStatus(firebaseUid).orElseGet(AccountDeletionStatusResponse::notScheduled);
    }

    public AccountDeletionStatusResponse requestDeletion(String firebaseUid) {
        jdbcTemplate.update(
                """
                INSERT INTO public.account_deletion_request
                    (firebase_uid, requested_at, scheduled_for, status, retry_after)
                VALUES (?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP + INTERVAL '7 days',
                    'PENDING', CURRENT_TIMESTAMP)
                ON CONFLICT (firebase_uid) DO NOTHING
                """,
                firebaseUid
        );
        return findStatus(firebaseUid).orElseThrow(() -> new IllegalStateException(
                "The account deletion request was not persisted."
        ));
    }

    public void cancelDeletion(String firebaseUid) {
        int deleted = jdbcTemplate.update(
                """
                DELETE FROM public.account_deletion_request
                WHERE firebase_uid = ?
                  AND status = 'PENDING'
                  AND scheduled_for > CURRENT_TIMESTAMP
                """,
                firebaseUid
        );
        if (deleted > 0) {
            return;
        }

        if (findStatus(firebaseUid).isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "There is no scheduled account deletion to cancel."
            );
        }
        throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "The account deletion has started and can no longer be canceled."
        );
    }

    @Scheduled(fixedDelayString = "${account-deletion.worker-delay-ms:60000}")
    public void processDueDeletions() {
        List<String> dueAccounts = jdbcTemplate.query(
                """
                SELECT firebase_uid
                FROM public.account_deletion_request
                WHERE scheduled_for <= CURRENT_TIMESTAMP
                  AND retry_after <= CURRENT_TIMESTAMP
                  AND (
                    status = 'PENDING'
                    OR (
                        status = 'PROCESSING'
                        AND processing_started_at < CURRENT_TIMESTAMP - INTERVAL '10 minutes'
                    )
                  )
                ORDER BY scheduled_for
                LIMIT 25
                """,
                (resultSet, rowNumber) -> resultSet.getString("firebase_uid")
        );

        for (String firebaseUid : dueAccounts) {
            if (!claimForProcessing(firebaseUid)) {
                continue;
            }
            try {
                firebaseAdminService.deleteFirebaseAccountData(firebaseUid);
                accountDeletionDataService.deletePostgresAccountData(firebaseUid);
                jdbcTemplate.update(
                        "DELETE FROM public.account_deletion_request WHERE firebase_uid = ?",
                        firebaseUid
                );
                logger.info("Completed scheduled account deletion.");
            } catch (IOException | com.google.firebase.auth.FirebaseAuthException
                     | InterruptedException | ExecutionException | RuntimeException exception) {
                if (exception instanceof InterruptedException) {
                    Thread.currentThread().interrupt();
                }
                logger.error(
                        "Scheduled account deletion failed; it will be retried.",
                        exception
                );
                scheduleRetry(firebaseUid);
            }
        }
    }

    private boolean claimForProcessing(String firebaseUid) {
        return jdbcTemplate.update(
                """
                UPDATE public.account_deletion_request
                SET status = 'PROCESSING',
                    processing_started_at = CURRENT_TIMESTAMP,
                    attempt_count = attempt_count + 1
                WHERE firebase_uid = ?
                  AND scheduled_for <= CURRENT_TIMESTAMP
                  AND retry_after <= CURRENT_TIMESTAMP
                  AND (
                    status = 'PENDING'
                    OR (
                        status = 'PROCESSING'
                        AND processing_started_at < CURRENT_TIMESTAMP - INTERVAL '10 minutes'
                    )
                  )
                """,
                firebaseUid
        ) == 1;
    }

    private void scheduleRetry(String firebaseUid) {
        jdbcTemplate.update(
                """
                UPDATE public.account_deletion_request
                SET status = 'PENDING',
                    retry_after = CURRENT_TIMESTAMP
                        + (LEAST(60, GREATEST(5, attempt_count * 5)) * INTERVAL '1 minute'),
                    processing_started_at = NULL
                WHERE firebase_uid = ?
                """,
                firebaseUid
        );
    }

    private Optional<AccountDeletionStatusResponse> findStatus(String firebaseUid) {
        List<AccountDeletionStatusResponse> rows = jdbcTemplate.query(
                """
                SELECT status, requested_at, scheduled_for
                FROM public.account_deletion_request
                WHERE firebase_uid = ?
                """,
                this::mapStatus,
                firebaseUid
        );
        return rows.stream().findFirst();
    }

    private AccountDeletionStatusResponse mapStatus(ResultSet resultSet, int rowNumber)
            throws SQLException {
        OffsetDateTime requestedAt = resultSet.getObject("requested_at", OffsetDateTime.class);
        OffsetDateTime scheduledFor = resultSet.getObject("scheduled_for", OffsetDateTime.class);
        return new AccountDeletionStatusResponse(
                true,
                resultSet.getString("status"),
                requestedAt.toInstant(),
                scheduledFor.toInstant()
        );
    }
}
