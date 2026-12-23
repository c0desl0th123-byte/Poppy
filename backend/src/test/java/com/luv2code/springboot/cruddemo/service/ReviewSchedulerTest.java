package com.luv2code.springboot.cruddemo.service;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;

class ReviewSchedulerTest {

    private static final ReviewScheduler.State NEW_WORD =
            new ReviewScheduler.State(0, 0, ReviewScheduler.INITIAL_EASE);

    @Test
    void rememberedWordsComeBackAfterOneThenSixDaysThenGrowByEase() {
        var first = ReviewScheduler.next(NEW_WORD, true);
        var second = ReviewScheduler.next(first, true);
        var third = ReviewScheduler.next(second, true);

        assertEquals(1, first.intervalDays());
        assertEquals(6, second.intervalDays());
        assertEquals(15, third.intervalDays());
        assertEquals(3, third.repetitions());
        assertEquals(ReviewScheduler.INITIAL_EASE, third.ease());
    }

    @Test
    void forgettingRestartsTheRunAndLowersTheEase() {
        var learned = new ReviewScheduler.State(4, 40, 2.5);

        var missed = ReviewScheduler.next(learned, false);

        assertEquals(0, missed.repetitions());
        assertEquals(1, missed.intervalDays());
        assertEquals(2.3, missed.ease(), 1e-9);
    }

    @Test
    void easeNeverDropsBelowTheMinimum() {
        var state = new ReviewScheduler.State(0, 1, 1.4);

        state = ReviewScheduler.next(state, false);
        state = ReviewScheduler.next(state, false);

        assertEquals(ReviewScheduler.MIN_EASE, state.ease(), 1e-9);
    }

    @Test
    void intervalsAreCappedAtAYear() {
        var state = new ReviewScheduler.State(10, 300, 2.5);

        assertEquals(ReviewScheduler.MAX_INTERVAL_DAYS,
                ReviewScheduler.next(state, true).intervalDays());
    }
}
