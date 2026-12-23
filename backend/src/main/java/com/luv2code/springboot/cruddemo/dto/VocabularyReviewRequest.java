package com.luv2code.springboot.cruddemo.dto;

import java.time.LocalDate;

/**
 * One flashcard answer. {@code today} is the learner's local date, so the next
 * review lands on the right calendar day wherever they are.
 */
public record VocabularyReviewRequest(
        Boolean remembered,
        LocalDate today
) {
}
