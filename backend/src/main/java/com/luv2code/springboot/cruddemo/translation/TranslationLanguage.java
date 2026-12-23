package com.luv2code.springboot.cruddemo.translation;

import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;

/**
 * A language as the translators see it: the name shown to people (and given to
 * Claude) and, where known, the ISO code Amazon Translate needs.
 */
public record TranslationLanguage(String name, String isoCode) {

    // Checked in order, so "traditional chinese" wins over "chinese".
    private static final Map<String, String> CODES_BY_NAME = new LinkedHashMap<>();

    static {
        CODES_BY_NAME.put("traditional chinese", "zh-TW");
        CODES_BY_NAME.put("chinese", "zh");
        CODES_BY_NAME.put("mandarin", "zh");
        CODES_BY_NAME.put("english", "en");
        CODES_BY_NAME.put("japanese", "ja");
        CODES_BY_NAME.put("korean", "ko");
        CODES_BY_NAME.put("spanish", "es");
        CODES_BY_NAME.put("french", "fr");
        CODES_BY_NAME.put("german", "de");
        CODES_BY_NAME.put("italian", "it");
        CODES_BY_NAME.put("portuguese", "pt");
        CODES_BY_NAME.put("russian", "ru");
        CODES_BY_NAME.put("vietnamese", "vi");
        CODES_BY_NAME.put("thai", "th");
        CODES_BY_NAME.put("indonesian", "id");
        CODES_BY_NAME.put("malay", "ms");
        CODES_BY_NAME.put("hindi", "hi");
        CODES_BY_NAME.put("arabic", "ar");
        CODES_BY_NAME.put("tagalog", "tl");
        CODES_BY_NAME.put("filipino", "tl");
        CODES_BY_NAME.put("dutch", "nl");
        CODES_BY_NAME.put("turkish", "tr");
        CODES_BY_NAME.put("polish", "pl");
    }

    /** A language name from the languages table, e.g. "English (US)". */
    public static TranslationLanguage fromName(String name) {
        String normalized = name.toLowerCase(Locale.ROOT);
        for (var entry : CODES_BY_NAME.entrySet()) {
            if (normalized.contains(entry.getKey())) {
                return new TranslationLanguage(name, entry.getValue());
            }
        }
        return new TranslationLanguage(name, null);
    }

    /** Identifies the language in the cache: its code when known, else its name. */
    public String cacheKey() {
        return isoCode != null ? isoCode : name.toLowerCase(Locale.ROOT);
    }
}
