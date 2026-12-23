package com.luv2code.springboot.cruddemo.translation;

import com.luv2code.springboot.cruddemo.dao.SettingsRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Translates reader sentences from the passage language into the learner's
 * native language, caching every result so a sentence is paid for once.
 */
@Service
public class SentenceTranslationService {

    public record Result(String text, String translation, String targetLanguage, boolean cached) {
    }

    static final int MAX_TEXT_LENGTH = 500;

    private static final Logger log = LoggerFactory.getLogger(SentenceTranslationService.class);

    private static final Map<String, TranslationLanguage> SOURCES = Map.of(
            "chinese", new TranslationLanguage("Simplified Chinese", "zh"),
            "japanese", new TranslationLanguage("Japanese", "ja"),
            "korean", new TranslationLanguage("Korean", "ko"));

    private final ObjectProvider<TranslationProvider> providers;
    private final SettingsRepository settingsRepository;
    private final JdbcTemplate jdbc;
    private final int dailyLimitPerUser;
    // Provider calls per user today. In memory: a restart resets it, which is
    // fine for a cost guard.
    private final Map<Integer, AtomicInteger> callsToday = new ConcurrentHashMap<>();
    private volatile LocalDate countingDay = LocalDate.now(ZoneOffset.UTC);

    public SentenceTranslationService(ObjectProvider<TranslationProvider> providers,
                                      SettingsRepository settingsRepository,
                                      JdbcTemplate jdbc,
                                      @Value("${translation.daily-limit-per-user:300}") int dailyLimitPerUser) {
        this.providers = providers;
        this.settingsRepository = settingsRepository;
        this.jdbc = jdbc;
        this.dailyLimitPerUser = dailyLimitPerUser;
    }

    public Result translate(int userId, String rawText, String passageLanguage) {
        String text = rawText == null ? "" : rawText.strip();
        if (text.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "There is no sentence to translate.");
        }
        if (text.length() > MAX_TEXT_LENGTH) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Sentences longer than " + MAX_TEXT_LENGTH + " characters can't be translated.");
        }

        var settings = settingsRepository.findByUserId(userId);
        if (settings == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Settings not found for this user.");
        }
        if (settings.getNativelanguage() == null || settings.getNativelanguage().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Choose your native language in Settings to see translations.");
        }
        TranslationLanguage source = sourceLanguage(
                passageLanguage != null ? passageLanguage : settings.getTargetlanguage());
        TranslationLanguage target = TranslationLanguage.fromName(settings.getNativelanguage());
        if (source.isoCode().equals(target.isoCode())) {
            return new Result(text, text, target.name(), true);
        }

        String hash = sha256(text);
        List<String> cached = jdbc.queryForList(
                "SELECT translated_text FROM public.sentence_translation"
                        + " WHERE source_language = ? AND target_language = ? AND source_hash = ?",
                String.class, source.cacheKey(), target.cacheKey(), hash);
        if (!cached.isEmpty()) {
            return new Result(text, cached.getFirst(), target.name(), true);
        }

        TranslationProvider provider = providers.getIfAvailable();
        if (provider == null) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Sentence translation isn't available yet.");
        }
        countCall(userId);

        String translation;
        try {
            translation = provider.translate(text, source, target);
        } catch (TranslationException e) {
            log.warn("Sentence translation via {} failed: {}", provider.name(), e.getMessage(), e.getCause());
            throw new ResponseStatusException(
                    e.isRetryable() ? HttpStatus.SERVICE_UNAVAILABLE : HttpStatus.BAD_GATEWAY, e.getMessage());
        }

        jdbc.update("INSERT INTO public.sentence_translation"
                        + " (source_language, target_language, source_hash, source_text, translated_text, provider)"
                        + " VALUES (?, ?, ?, ?, ?, ?)"
                        + " ON CONFLICT (source_language, target_language, source_hash) DO NOTHING",
                source.cacheKey(), target.cacheKey(), hash, text, translation, provider.name());
        return new Result(text, translation, target.name(), false);
    }

    private static TranslationLanguage sourceLanguage(String language) {
        if (language != null) {
            String normalized = language.toLowerCase(Locale.ROOT);
            if (normalized.contains("mandarin")) normalized = "chinese";
            for (var entry : SOURCES.entrySet()) {
                if (normalized.contains(entry.getKey())) return entry.getValue();
            }
        }
        throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                "Only Chinese, Japanese and Korean sentences can be translated.");
    }

    private void countCall(int userId) {
        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        if (!today.equals(countingDay)) {
            synchronized (callsToday) {
                if (!today.equals(countingDay)) {
                    callsToday.clear();
                    countingDay = today;
                }
            }
        }
        int calls = callsToday.computeIfAbsent(userId, id -> new AtomicInteger()).incrementAndGet();
        if (calls > dailyLimitPerUser) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
                    "You've reached today's translation limit. Please try again tomorrow.");
        }
    }

    private static String sha256(String text) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(text.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 is not available", e);
        }
    }
}
