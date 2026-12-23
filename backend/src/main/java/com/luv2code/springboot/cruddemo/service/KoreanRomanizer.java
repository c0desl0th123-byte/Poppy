package com.luv2code.springboot.cruddemo.service;

/**
 * Revised Romanization of Korean, one syllable at a time (학교 → hakgyo). Sound
 * changes between syllables are not applied, so 한국어 gives "hangukeo" where
 * the spoken form is "hangugeo": it is a reading aid, not a pronunciation guide.
 */
public final class KoreanRomanizer {
    private static final int SYLLABLE_BASE = 0xAC00;
    private static final int SYLLABLE_LAST = 0xD7A3;

    private static final String[] INITIALS = {
            "g", "kk", "n", "d", "tt", "r", "m", "b", "pp", "s",
            "ss", "", "j", "jj", "ch", "k", "t", "p", "h"};
    private static final String[] VOWELS = {
            "a", "ae", "ya", "yae", "eo", "e", "yeo", "ye", "o", "wa", "wae",
            "oe", "yo", "u", "wo", "we", "wi", "yu", "eu", "ui", "i"};
    // Final consonants are written as they sound at the end of a syllable.
    private static final String[] FINALS = {
            "", "k", "k", "k", "n", "n", "n", "t", "l", "k", "m", "l", "l", "l",
            "p", "l", "m", "p", "p", "t", "t", "ng", "t", "t", "k", "t", "p", "t"};

    private KoreanRomanizer() {
    }

    public static boolean containsHangul(String text) {
        return text != null && text.codePoints().anyMatch(KoreanRomanizer::isSyllable);
    }

    /** Romanizes the Hangul syllables in text; any other character is kept. Null if there is no Hangul. */
    public static String romanize(String text) {
        if (!containsHangul(text)) {
            return null;
        }
        StringBuilder result = new StringBuilder();
        text.codePoints().forEach(codePoint -> {
            if (!isSyllable(codePoint)) {
                result.appendCodePoint(codePoint);
                return;
            }
            int index = codePoint - SYLLABLE_BASE;
            result.append(INITIALS[index / 588])
                    .append(VOWELS[(index % 588) / 28])
                    .append(FINALS[index % 28]);
        });
        return result.toString();
    }

    private static boolean isSyllable(int codePoint) {
        return codePoint >= SYLLABLE_BASE && codePoint <= SYLLABLE_LAST;
    }
}
