package com.luv2code.springboot.cruddemo.dto;

import java.time.Instant;

public record AccountDeletionStatusResponse(
        boolean scheduled,
        String status,
        Instant requestedAt,
        Instant scheduledFor
) {
    public static AccountDeletionStatusResponse notScheduled() {
        return new AccountDeletionStatusResponse(false, null, null, null);
    }
}
