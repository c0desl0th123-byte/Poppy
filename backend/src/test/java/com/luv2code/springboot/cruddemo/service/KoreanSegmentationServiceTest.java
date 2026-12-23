package com.luv2code.springboot.cruddemo.service;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class KoreanSegmentationServiceTest {

    @Test
    void splitsWordsFromSpacesAndPunctuation() {
        List<String> parts = KoreanSegmentationService.segmentText("저는 학교에서, 공부했어요!\n네.");
        assertThat(parts).containsExactly(
                "저는", " ", "학교에서", ", ", "공부했어요", "!\n", "네", ".");
    }

    @Test
    void partsJoinBackToTheText() {
        String text = "  한국어를 배워요 (2026년) ";
        assertThat(String.join("", KoreanSegmentationService.segmentText(text))).isEqualTo(text);
        assertThat(KoreanSegmentationService.segmentText("")).isEmpty();
    }
}
