package com.luv2code.springboot.cruddemo.service;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

class KoreanRomanizerTest {

    @Test
    void romanizesSyllableBySyllable() {
        assertEquals("hakgyo", KoreanRomanizer.romanize("학교"));
        assertEquals("hanguk", KoreanRomanizer.romanize("한국"));
        assertEquals("saram", KoreanRomanizer.romanize("사람"));
        // No sound changes between syllables: spoken "hangugeo".
        assertEquals("hangukeo", KoreanRomanizer.romanize("한국어"));
    }

    @Test
    void keepsOtherCharactersAndIgnoresTextWithoutHangul() {
        assertEquals("K-pop gayo", KoreanRomanizer.romanize("K-pop 가요"));
        assertNull(KoreanRomanizer.romanize("hello"));
        assertNull(KoreanRomanizer.romanize(null));
    }
}
