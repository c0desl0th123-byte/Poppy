package com.luv2code.springboot.cruddemo.service;

import com.luv2code.springboot.cruddemo.dto.ActivitySummaryDto;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Service
public class ActivityService {

    static final int MAX_SECONDS_PER_REPORT = 3600;
    static final int SECONDS_PER_DAY = 86_400;
    static final int WEEK_DAYS = 7;

    private static final String WORD_TABLES = "SELECT status_level, last_reviewed_at, created_at"
            + " FROM public.user_word_progress_chinese WHERE user_id = ?"
            + " UNION ALL SELECT status_level, last_reviewed_at, created_at"
            + " FROM public.user_word_progress_japanese WHERE user_id = ?"
            + " UNION ALL SELECT status_level, last_reviewed_at, created_at"
            + " FROM public.user_word_progress_korean WHERE user_id = ?";

    private final JdbcTemplate jdbc;

    public ActivityService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** Adds listening time to the learner's day and returns that day's total. */
    public int recordListening(int userId, LocalDate day, int seconds) {
        if (seconds < 1 || seconds > MAX_SECONDS_PER_REPORT) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Seconds must be between 1 and " + MAX_SECONDS_PER_REPORT + ".");
        }
        LocalDate listenedOn = LearnerDates.resolveToday(day);
        Integer total = jdbc.queryForObject("INSERT INTO public.user_listening_day AS listening"
                        + " (user_id, listened_on, seconds) VALUES (?, ?, ?)"
                        + " ON CONFLICT (user_id, listened_on) DO UPDATE SET"
                        + " seconds = LEAST(" + SECONDS_PER_DAY + ", listening.seconds + EXCLUDED.seconds),"
                        + " updated_at = CURRENT_TIMESTAMP"
                        + " RETURNING seconds",
                Integer.class, userId, listenedOn, Math.min(seconds, SECONDS_PER_DAY));
        return total == null ? 0 : total;
    }

    // Completions and reviews are stamped with the server's clock, so the week's
    // boundaries for those are approximate across time zones. Listening days use
    // the learner's own dates.
    public ActivitySummaryDto summary(int userId, LocalDate today) {
        LocalDate day = LearnerDates.resolveToday(today);
        LocalDate weekStart = day.minusDays(WEEK_DAYS - 1);
        LocalDateTime from = weekStart.atStartOfDay();
        LocalDateTime until = day.plusDays(1).atStartOfDay();

        int listeningToday = intOf(jdbc.queryForObject(
                "SELECT COALESCE(SUM(seconds), 0) FROM public.user_listening_day"
                        + " WHERE user_id = ? AND listened_on = ?",
                Integer.class, userId, day));
        int listeningWeek = intOf(jdbc.queryForObject(
                "SELECT COALESCE(SUM(seconds), 0) FROM public.user_listening_day"
                        + " WHERE user_id = ? AND listened_on BETWEEN ? AND ?",
                Integer.class, userId, weekStart, day));
        int stories = intOf(jdbc.queryForObject(
                "SELECT COUNT(*) FROM public.user_passage_completion"
                        + " WHERE user_id = ? AND completed_at >= ? AND completed_at < ?",
                Integer.class, userId, from, until));
        int[] words = jdbc.queryForObject(
                "SELECT"
                        + " COUNT(*) FILTER (WHERE status_level = 4 AND last_reviewed_at >= ?) AS learned,"
                        + " COUNT(*) FILTER (WHERE created_at >= ?) AS saved"
                        + " FROM (" + WORD_TABLES + ") words",
                (row, n) -> new int[] {row.getInt("learned"), row.getInt("saved")},
                from, from, userId, userId, userId);

        return new ActivitySummaryDto(day, listeningToday, weekStart, stories, listeningWeek,
                words[0], words[1]);
    }

    private static int intOf(Integer value) {
        return value == null ? 0 : value;
    }
}
