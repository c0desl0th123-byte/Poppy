package com.luv2code.springboot.cruddemo.service;

import com.luv2code.springboot.cruddemo.dto.KoreanDictionaryEntryDto;
import com.luv2code.springboot.cruddemo.dto.KoreanDictionaryResultDto;
import com.luv2code.springboot.cruddemo.exception.ResourceNotFoundException;
import jakarta.annotation.PostConstruct;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Korean-English lookups from kodict.tsv (Wiktionary, built by scripts/build_korean_dictionary.py). */
@Service
public class KoreanDictionaryService {
    private static final String RESOURCE = "kodict.tsv";

    private final KoreanMorphology morphology;
    private Map<String, List<KoreanDictionaryEntryDto>> entries = Map.of();

    public KoreanDictionaryService(KoreanMorphology morphology) {
        this.morphology = morphology;
    }

    @PostConstruct
    void loadDictionary() {
        var decoder = StandardCharsets.UTF_8.newDecoder()
                .onMalformedInput(CodingErrorAction.REPORT)
                .onUnmappableCharacter(CodingErrorAction.REPORT);
        Map<String, List<KoreanDictionaryEntryDto>> index = new HashMap<>();
        ClassPathResource resource = new ClassPathResource(RESOURCE);
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(resource.getInputStream(), decoder))) {
            String header = reader.readLine();
            if (header == null || !header.startsWith("# KODICT")) {
                throw new IllegalStateException("Korean dictionary header is missing or invalid.");
            }
            String line;
            int lineNumber = 1;
            while ((line = reader.readLine()) != null) {
                lineNumber++;
                if (line.isBlank()) {
                    continue;
                }
                KoreanDictionaryEntryDto entry = parseEntry(line, lineNumber);
                index.computeIfAbsent(entry.word(), ignored -> new ArrayList<>()).add(entry);
            }
        } catch (IOException exception) {
            throw new IllegalStateException("Unable to load or decode the Korean dictionary.", exception);
        }
        if (index.isEmpty()) {
            throw new IllegalStateException("Korean dictionary contains no entries.");
        }
        index.replaceAll((key, value) -> List.copyOf(value));
        entries = Map.copyOf(index);
    }

    public KoreanDictionaryResultDto findByWord(String word) {
        if (word == null || word.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Dictionary word must not be blank.");
        }
        String requestedWord = word.strip();
        String matchedWord = findDictionaryForm(requestedWord);
        if (matchedWord == null) {
            throw new ResourceNotFoundException("No Korean dictionary entry found for word: " + requestedWord);
        }
        return new KoreanDictionaryResultDto(requestedWord, matchedWord, entries.get(matchedWord));
    }

    /**
     * The form vocabulary is saved under: the dictionary form found for the word
     * (학교에서 → 학교), or the word itself when the dictionary has none.
     */
    public String lemmaOf(String word) {
        String matched = findDictionaryForm(word.strip());
        return matched == null ? word.strip() : matched;
    }

    private String findDictionaryForm(String word) {
        if (entries.containsKey(word)) {
            return word;
        }
        return morphology.lemmaCandidates(word).stream()
                .filter(entries::containsKey)
                .findFirst()
                .orElse(null);
    }

    private KoreanDictionaryEntryDto parseEntry(String line, int lineNumber) {
        String[] fields = line.split("\t", -1);
        if (fields.length != 4 || fields[0].isBlank() || fields[3].isBlank()) {
            throw new IllegalStateException("Invalid Korean dictionary entry at line " + lineNumber + ".");
        }
        List<String> definitions = Arrays.stream(fields[3].split(" \\| "))
                .map(String::strip)
                .filter(definition -> !definition.isEmpty())
                .toList();
        return new KoreanDictionaryEntryDto(
                fields[0],
                fields[1].isBlank() ? KoreanRomanizer.romanize(fields[0]) : fields[1],
                fields[2].isBlank() ? null : fields[2],
                definitions);
    }
}
