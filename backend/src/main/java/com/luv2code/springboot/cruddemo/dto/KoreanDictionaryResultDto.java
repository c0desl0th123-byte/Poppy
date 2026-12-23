package com.luv2code.springboot.cruddemo.dto;

import java.util.List;

/** matchedWord is the dictionary form found for requestedWord (학교에서 → 학교). */
public record KoreanDictionaryResultDto(
        String requestedWord,
        String matchedWord,
        List<KoreanDictionaryEntryDto> entries
) {
}
