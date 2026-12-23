package com.luv2code.springboot.cruddemo.dto;

import java.util.List;

public record KoreanDictionaryEntryDto(
        String word,
        String romanization,
        String partOfSpeech,
        List<String> definitions
) {
}
