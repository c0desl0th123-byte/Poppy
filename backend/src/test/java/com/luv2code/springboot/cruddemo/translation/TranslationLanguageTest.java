package com.luv2code.springboot.cruddemo.translation;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

class TranslationLanguageTest {

    @Test
    void seededLanguageNamesMapToIsoCodes() {
        assertEquals("en", TranslationLanguage.fromName("English (US)").isoCode());
        assertEquals("zh", TranslationLanguage.fromName("Simplified Chinese").isoCode());
        assertEquals("ja", TranslationLanguage.fromName("Japanese").isoCode());
        assertEquals("ko", TranslationLanguage.fromName("Korean").isoCode());
    }

    @Test
    void traditionalChineseIsNotMistakenForSimplified() {
        assertEquals("zh-TW", TranslationLanguage.fromName("Traditional Chinese").isoCode());
    }

    @Test
    void unknownLanguagesKeepTheirNameForTheCache() {
        var language = TranslationLanguage.fromName("Klingon");

        assertNull(language.isoCode());
        assertEquals("klingon", language.cacheKey());
    }
}
