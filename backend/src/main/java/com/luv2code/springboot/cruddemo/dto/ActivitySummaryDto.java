package com.luv2code.springboot.cruddemo.dto;

import java.time.LocalDate;

/**
 * Today's listening time plus totals for the last seven days, today included.
 * Words learned are words the learner remembered at their latest review this
 * week; new words are words first saved this week.
 */
public record ActivitySummaryDto(
        LocalDate today,
        int listeningSecondsToday,
        LocalDate weekStart,
        int storiesFinished,
        int listeningSeconds,
        int wordsLearned,
        int newWords
) {
}
