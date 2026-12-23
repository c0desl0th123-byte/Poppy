package com.luv2code.springboot.cruddemo.service;

import com.hankcs.hanlp.HanLP;
import com.hankcs.hanlp.seg.common.Term;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.List;

/**
 * Segments free text (such as podcast transcript lines) into words. Every
 * result keeps all of its text: the parts of one line join back to that line.
 */
@Service
public class TextSegmentationService {
    private static final int MAX_TEXTS = 20_000;
    private static final int MAX_TOTAL_CHARACTERS = 1_000_000;

    private final JapaneseSegmentationService japaneseSegmentationService;

    public TextSegmentationService(JapaneseSegmentationService japaneseSegmentationService) {
        this.japaneseSegmentationService = japaneseSegmentationService;
    }

    public List<List<String>> segment(List<String> texts, String language) {
        if (texts == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "texts is required.");
        }
        if (texts.size() > MAX_TEXTS
                || texts.stream().mapToLong(text -> text == null ? 0 : text.length()).sum()
                        > MAX_TOTAL_CHARACTERS) {
            throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE, "Too much text to segment.");
        }
        String normalized = language == null ? "" : language.trim().toLowerCase(java.util.Locale.ROOT);
        if (!normalized.equals("chinese") && !normalized.equals("japanese") && !normalized.equals("korean")) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Language must be Chinese, Japanese or Korean.");
        }

        List<List<String>> result = new ArrayList<>(texts.size());
        for (String text : texts) {
            if (text == null || text.isEmpty()) {
                result.add(List.of());
            } else {
                result.add(switch (normalized) {
                    case "japanese" -> japaneseSegmentationService.segmentText(text);
                    case "korean" -> KoreanSegmentationService.segmentText(text);
                    default -> segmentChinese(text);
                });
            }
        }
        return result;
    }

    private List<String> segmentChinese(String text) {
        List<String> result = new ArrayList<>();
        int position = 0;
        for (Term term : HanLP.segment(text)) {
            String word = term.word;
            if (word == null || word.isEmpty()) continue;
            int start = text.indexOf(word, position);
            if (start < 0) continue;
            if (start > position) result.add(text.substring(position, start));
            result.add(word);
            position = start + word.length();
        }
        if (position < text.length()) result.add(text.substring(position));
        return result;
    }
}
