package com.luv2code.springboot.cruddemo.service;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class KoreanMorphologyTest {
    private final KoreanMorphology morphology = new KoreanMorphology();

    @Test
    void stripsParticlesFromNouns() {
        assertThat(morphology.lemmaCandidates("학교에서")).containsExactly("학교");
        assertThat(morphology.lemmaCandidates("사람들이")).containsExactly("사람");
    }

    @Test
    void findsTheDictionaryFormOfVerbsAndAdjectives() {
        assertThat(morphology.lemmaCandidates("먹었어요")).containsExactly("먹다");
        assertThat(morphology.lemmaCandidates("예쁜")).containsExactly("예쁘다");
        assertThat(morphology.lemmaCandidates("갔습니다")).containsExactly("가다");
        assertThat(morphology.lemmaCandidates("들었어요")).containsExactly("듣다");
    }

    @Test
    void joinsNounsWithTheVerbSuffixHada() {
        assertThat(morphology.lemmaCandidates("공부했다")).containsExactly("공부하다", "공부");
        assertThat(morphology.lemmaCandidates("좋아해요")).containsExactly("좋아하다", "좋다");
    }

    @Test
    void leavesOutTheWordItself() {
        assertThat(morphology.lemmaCandidates("빨리")).isEmpty();
        assertThat(morphology.lemmaCandidates(" ")).isEmpty();
    }
}
