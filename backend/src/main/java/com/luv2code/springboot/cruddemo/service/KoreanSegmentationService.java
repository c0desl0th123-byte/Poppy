package com.luv2code.springboot.cruddemo.service;

import com.luv2code.springboot.cruddemo.dao.KoreanPassageRepository;
import com.luv2code.springboot.cruddemo.dto.KoreanSegmentedWordDto;
import com.luv2code.springboot.cruddemo.exception.ResourceNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Splits Korean text into the words a reader taps. Korean separates words with
 * spaces, so a word is a run of letters and digits (학교에서); the dictionary
 * form behind it (학교) is found when it is looked up.
 */
@Service
public class KoreanSegmentationService {
    private static final Pattern WORD = Pattern.compile("[\\p{L}\\p{N}]+");

    private final KoreanPassageRepository passageRepository;
    private final KoreanDictionaryService dictionaryService;

    public KoreanSegmentationService(KoreanPassageRepository passageRepository,
                                     KoreanDictionaryService dictionaryService) {
        this.passageRepository = passageRepository;
        this.dictionaryService = dictionaryService;
    }

    /** Words and the text between them, in order; the parts join back to the text. */
    public static List<String> segmentText(String text) {
        List<String> result = new ArrayList<>();
        Matcher matcher = WORD.matcher(text);
        int position = 0;
        while (matcher.find()) {
            if (matcher.start() > position) result.add(text.substring(position, matcher.start()));
            result.add(matcher.group());
            position = matcher.end();
        }
        if (position < text.length()) result.add(text.substring(position));
        return result;
    }

    static boolean isWord(String part) {
        return WORD.matcher(part).matches();
    }

    @Transactional(readOnly = true)
    public List<KoreanSegmentedWordDto> segmentPassage(long passageId) {
        String text = passageRepository.findById(passageId)
                .orElseThrow(() -> new ResourceNotFoundException("Korean passage not found"))
                .getPassage();
        if (text == null) {
            throw new IllegalStateException("Korean passage has no text");
        }
        Map<String, String> lemmas = new HashMap<>();
        return segmentText(text).stream()
                .map(part -> isWord(part)
                        ? new KoreanSegmentedWordDto(
                                part,
                                KoreanRomanizer.romanize(part),
                                lemmas.computeIfAbsent(part, dictionaryService::lemmaOf),
                                null)
                        : new KoreanSegmentedWordDto(part, null, null, null))
                .toList();
    }
}
