package com.luv2code.springboot.cruddemo.service;

import com.luv2code.springboot.cruddemo.exception.ResourceNotFoundException;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class KoreanDictionaryServiceTest {
    private static KoreanDictionaryService dictionary;

    @BeforeAll
    static void loadDictionary() {
        dictionary = new KoreanDictionaryService(new KoreanMorphology());
        dictionary.loadDictionary();
    }

    @Test
    void findsExactWords() {
        var result = dictionary.findByWord("학교");
        assertThat(result.matchedWord()).isEqualTo("학교");
        assertThat(result.entries().getFirst().romanization()).isEqualTo("hakgyo");
        assertThat(result.entries().getFirst().definitions()).contains("school");
    }

    @Test
    void findsTheDictionaryFormOfInflectedWords() {
        assertThat(dictionary.findByWord("학교에서").matchedWord()).isEqualTo("학교");
        assertThat(dictionary.findByWord("먹었어요").matchedWord()).isEqualTo("먹다");
        assertThat(dictionary.findByWord("공부했다").matchedWord()).isEqualTo("공부하다");
    }

    @Test
    void savesUnknownWordsAsTheyAre() {
        assertThat(dictionary.lemmaOf("학교에서")).isEqualTo("학교");
        assertThat(dictionary.lemmaOf("xyzzy")).isEqualTo("xyzzy");
        assertThatThrownBy(() -> dictionary.findByWord("xyzzy"))
                .isInstanceOf(ResourceNotFoundException.class);
    }
}
