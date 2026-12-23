package com.luv2code.springboot.cruddemo.dto;

/**
 * One piece of a Korean passage: a word, or the spaces and punctuation between
 * words (romanization and lemma null). lemma is the dictionary form vocabulary
 * is saved under, so statusLevel is the lemma's.
 */
public record KoreanSegmentedWordDto(String word, String romanization, String lemma, Integer statusLevel) {
}
