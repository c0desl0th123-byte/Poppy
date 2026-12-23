package com.luv2code.springboot.cruddemo.service;

import com.luv2code.springboot.cruddemo.dao.SettingsRepository;
import com.luv2code.springboot.cruddemo.dto.VocabularyStatusDto;
import com.luv2code.springboot.cruddemo.exception.ResourceNotFoundException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class VocabularyProgressServiceImpl implements VocabularyProgressService {
    private record Progress(Long userId, String word, int status, int count, boolean favorite,
                            LocalDate nextReviewOn, int intervalDays) {}
    private enum Operation { LOOKUP, STATUS, FAVORITE }

    private static final String PROGRESS_COLUMNS = "user_id, word, status_level, lookup_count, is_favorite,"
            + " next_review_on, review_interval_days";

    private static final RowMapper<Progress> PROGRESS_MAPPER = (row, n) ->
            new Progress(row.getLong("user_id"), row.getString("word"), row.getInt("status_level"),
                    row.getInt("lookup_count"), row.getBoolean("is_favorite"),
                    row.getObject("next_review_on", LocalDate.class), row.getInt("review_interval_days"));

    private static final RowMapper<ReviewScheduler.State> SCHEDULE_MAPPER = (row, n) ->
            new ReviewScheduler.State(row.getInt("review_repetitions"),
                    row.getInt("review_interval_days"), row.getDouble("ease_factor"));

    private final JdbcTemplate jdbc;
    private final DictionaryService dictionary;
    private final JapaneseDictionaryService japaneseDictionary;
    private final KoreanDictionaryService koreanDictionary;
    private final SettingsRepository settingsRepository;

    public VocabularyProgressServiceImpl(JdbcTemplate jdbc, DictionaryService dictionary,
                                         JapaneseDictionaryService japaneseDictionary,
                                         KoreanDictionaryService koreanDictionary,
                                         SettingsRepository settingsRepository) {
        this.jdbc = jdbc;
        this.dictionary = dictionary;
        this.japaneseDictionary = japaneseDictionary;
        this.koreanDictionary = koreanDictionary;
        this.settingsRepository = settingsRepository;
    }

    private String resolveLanguage(Long userId, String language) {
        if (userId == null || userId < 1 || userId > Integer.MAX_VALUE) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A valid userId is required.");
        }
        if (language == null) {
            var settings = settingsRepository.findByUserId(userId.intValue());
            if (settings == null || settings.getTargetlanguage() == null) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "User target language not found.");
            }
            language = settings.getTargetlanguage();
        }
        String normalized = language.toLowerCase(Locale.ROOT);
        if (normalized.contains("japanese")) return "Japanese";
        if (normalized.contains("korean")) return "Korean";
        if (normalized.contains("chinese") || normalized.contains("mandarin")) return "Chinese";
        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Language must be Chinese, Japanese or Korean.");
    }

    private String table(String language) {
        return switch (language) {
            case "Japanese" -> "public.user_word_progress_japanese";
            case "Korean" -> "public.user_word_progress_korean";
            default -> "public.user_word_progress_chinese";
        };
    }

    private void validateWord(String word) {
        if (word == null || word.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A valid word is required.");
        }
    }

    private VocabularyStatusDto toDto(Progress progress, String language) {
        String word = progress.word();
        String reading = null;
        List<String> definitions = null;
        try {
            if (language.equals("Japanese")) {
                var result = japaneseDictionary.findByWord(word);
                var entry = result.entries().getFirst();
                reading = entry.readings().isEmpty() ? null : String.join(", ", entry.readings());
                definitions = result.entries().stream().flatMap(e -> e.senses().stream())
                        .map(sense -> String.join("; ", sense.meanings())).toList();
            } else if (language.equals("Korean")) {
                var result = koreanDictionary.findByWord(word);
                reading = result.entries().getFirst().romanization();
                definitions = result.entries().stream()
                        .flatMap(entry -> entry.definitions().stream()).toList();
            } else {
                var entry = dictionary.findByWord(word);
                reading = entry.formattedPinyin();
                definitions = entry.definitions();
            }
        } catch (ResourceNotFoundException ignored) {
        }
        return new VocabularyStatusDto(progress.userId(), word, reading, definitions,
                progress.status(), progress.count(), progress.favorite(),
                progress.nextReviewOn(), progress.intervalDays());
    }

    @Override
    public List<VocabularyStatusDto> getVocabulary(Long userId, String language) {
        String resolved = resolveLanguage(userId, language);
        return jdbc.query("SELECT " + PROGRESS_COLUMNS + " FROM "
                        + table(resolved) + " WHERE user_id = ? ORDER BY last_lookup_at DESC",
                PROGRESS_MAPPER, userId).stream().map(progress -> toDto(progress, resolved)).toList();
    }

    private VocabularyStatusDto upsert(Long userId, String word, String language,
                                       Operation action, int status, boolean favorite) {
        validateWord(word);
        String resolved = resolveLanguage(userId, language);
        String table = table(resolved);
        String update = switch (action) {
            // Looking a word up again means it slipped: bring its review forward to
            // tomorrow if it was due later than that.
            case LOOKUP -> "lookup_count = progress.lookup_count + 1, last_lookup_at = CURRENT_TIMESTAMP,"
                    + " next_review_on = LEAST(progress.next_review_on, EXCLUDED.next_review_on)";
            case STATUS -> "status_level = EXCLUDED.status_level";
            case FAVORITE -> "is_favorite = EXCLUDED.is_favorite";
        };
        int count = action == Operation.LOOKUP ? 1 : 0;
        String sql = "INSERT INTO " + table + " AS progress"
                + " (user_id, word, status_level, lookup_count, is_favorite, last_lookup_at, next_review_on)"
                + " VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_DATE + 1)"
                + " ON CONFLICT (user_id, word) DO UPDATE SET " + update
                + " RETURNING " + PROGRESS_COLUMNS;
        Progress progress = jdbc.queryForObject(sql, PROGRESS_MAPPER, userId, word, status, count, favorite);
        return toDto(progress, resolved);
    }

    @Override
    public VocabularyStatusDto recordLookup(Long userId, String word, String language) {
        return upsert(userId, word, language, Operation.LOOKUP, 1, false);
    }

    @Override
    public VocabularyStatusDto updateStatus(Long userId, String word, int statusLevel, String language) {
        if (statusLevel < 0 || statusLevel > 4) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Status level must be between 0 and 4.");
        }
        return upsert(userId, word, language, Operation.STATUS, statusLevel, false);
    }

    @Override
    public VocabularyStatusDto updateFavorite(Long userId, String word, boolean favorite, String language) {
        return upsert(userId, word, language, Operation.FAVORITE, 1, favorite);
    }

    @Override
    @Transactional
    public VocabularyStatusDto review(Long userId, String word, boolean remembered, LocalDate today,
                                      String language) {
        validateWord(word);
        String resolved = resolveLanguage(userId, language);
        String table = table(resolved);
        LocalDate reviewDay = LearnerDates.resolveToday(today);

        List<ReviewScheduler.State> current = jdbc.query(
                "SELECT review_repetitions, review_interval_days, ease_factor FROM " + table
                        + " WHERE user_id = ? AND word = ? FOR UPDATE",
                SCHEDULE_MAPPER, userId, word);
        if (current.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "This word is not in your vocabulary.");
        }

        ReviewScheduler.State next = ReviewScheduler.next(current.getFirst(), remembered);
        Progress progress = jdbc.queryForObject("UPDATE " + table
                        + " SET status_level = ?, review_repetitions = ?, review_interval_days = ?,"
                        + " ease_factor = ?, next_review_on = ?, last_reviewed_at = CURRENT_TIMESTAMP"
                        + " WHERE user_id = ? AND word = ? RETURNING " + PROGRESS_COLUMNS,
                PROGRESS_MAPPER, remembered ? 4 : 0, next.repetitions(), next.intervalDays(),
                next.ease(), reviewDay.plusDays(next.intervalDays()), userId, word);
        return toDto(progress, resolved);
    }

    @Override
    public Map<String, Integer> getStatusLevels(Long userId, List<String> words, String language) {
        String resolved = resolveLanguage(userId, language);
        Set<String> requested = Set.copyOf(words);
        return jdbc.query("SELECT word, status_level FROM " + table(resolved) + " WHERE user_id = ?",
                        (row, n) -> Map.entry(row.getString("word"), row.getInt("status_level")), userId)
                .stream().filter(entry -> requested.contains(entry.getKey()))
                .collect(Collectors.toMap(Map.Entry::getKey, Map.Entry::getValue));
    }
}
