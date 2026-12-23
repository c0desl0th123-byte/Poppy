package com.luv2code.springboot.cruddemo.service;

/**
 * A simple SM-2 style schedule for flashcards with two answers: the learner
 * remembered the word, or didn't.
 *
 * <p>Remembering moves the word along 1 day, then 6 days, then the previous
 * interval times the ease factor. Forgetting starts the run again at 1 day and
 * lowers the ease, so a word that keeps slipping comes back more often.
 */
public final class ReviewScheduler {

    public static final double INITIAL_EASE = 2.5;
    static final double MIN_EASE = 1.3;
    static final double LAPSE_EASE_PENALTY = 0.2;
    static final int MAX_INTERVAL_DAYS = 365;

    public record State(int repetitions, int intervalDays, double ease) {
    }

    private ReviewScheduler() {
    }

    public static State next(State current, boolean remembered) {
        double ease = current.ease() >= MIN_EASE ? current.ease() : INITIAL_EASE;
        if (!remembered) {
            return new State(0, 1, Math.max(MIN_EASE, ease - LAPSE_EASE_PENALTY));
        }

        int repetitions = Math.max(0, current.repetitions()) + 1;
        int interval = switch (repetitions) {
            case 1 -> 1;
            case 2 -> 6;
            default -> (int) Math.round(Math.max(1, current.intervalDays()) * ease);
        };
        return new State(repetitions, Math.min(MAX_INTERVAL_DAYS, interval), ease);
    }
}
