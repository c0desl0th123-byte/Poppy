package com.luv2code.springboot.cruddemo.dto;

import java.time.LocalDate;

/** Seconds of podcast audio played since the app last reported, on {@code day}. */
public record ListeningTimeRequest(
        LocalDate day,
        Integer seconds
) {
}
