package com.luv2code.springboot.cruddemo.service;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;

/** Dates the app sends as the learner's local "today". */
public final class LearnerDates {

    private LearnerDates() {
    }

    // Every time zone is within a day of UTC, so a date further off than that
    // is a wrong clock or a bad request. A missing date falls back to UTC.
    public static LocalDate resolveToday(LocalDate today) {
        LocalDate utcToday = LocalDate.now(ZoneOffset.UTC);
        if (today == null) return utcToday;
        if (Math.abs(ChronoUnit.DAYS.between(utcToday, today)) > 1) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The date must be today.");
        }
        return today;
    }
}
