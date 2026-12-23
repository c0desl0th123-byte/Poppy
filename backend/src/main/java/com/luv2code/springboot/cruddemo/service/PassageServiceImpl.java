package com.luv2code.springboot.cruddemo.service;

import com.hankcs.hanlp.HanLP;
import com.luv2code.springboot.cruddemo.dao.JapanesePassageRepository;
import com.luv2code.springboot.cruddemo.dao.KoreanPassageRepository;
import com.luv2code.springboot.cruddemo.dao.PassageRepository;
import com.luv2code.springboot.cruddemo.dao.UserPassageRepository;
import com.luv2code.springboot.cruddemo.dto.CreatedPassageDto;
import com.luv2code.springboot.cruddemo.dto.PassageDto;
import com.luv2code.springboot.cruddemo.dto.PassageOnlyDto;
import com.luv2code.springboot.cruddemo.dto.PassageTitleOnlyDto;
import com.luv2code.springboot.cruddemo.dto.SegmentedWordDto;
import com.luv2code.springboot.cruddemo.entity.Passage;
import com.luv2code.springboot.cruddemo.entity.UserPassage;
import com.luv2code.springboot.cruddemo.exception.ResourceNotFoundException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Locale;
import java.util.Optional;

@Service
public class PassageServiceImpl implements PassageService {

    private PassageRepository passageRepository;
    private JapanesePassageRepository japanesePassageRepository;
    private KoreanPassageRepository koreanPassageRepository;
    private UserPassageRepository userPassageRepository;
    private DictionaryService dictionaryService;
    private VocabularyProgressService vocabularyProgressService;
    private JdbcTemplate jdbcTemplate;

    @Autowired
    public PassageServiceImpl(
            PassageRepository thePassageRepository,
            JapanesePassageRepository theJapanesePassageRepository,
            KoreanPassageRepository theKoreanPassageRepository,
            UserPassageRepository theUserPassageRepository,
            DictionaryService theDictionaryService,
            VocabularyProgressService theVocabularyProgressService,
            JdbcTemplate theJdbcTemplate) {
        jdbcTemplate = theJdbcTemplate;
        passageRepository = thePassageRepository;
        japanesePassageRepository = theJapanesePassageRepository;
        koreanPassageRepository = theKoreanPassageRepository;
        userPassageRepository = theUserPassageRepository;
        dictionaryService = theDictionaryService;
        vocabularyProgressService = theVocabularyProgressService;
    }

    @Override
    public PassageOnlyDto findById(long theId, String language) {
        if (language == null || language.equalsIgnoreCase("Chinese")) {
            if (theId <= 0 || theId > Integer.MAX_VALUE) {
                throw new ResourceNotFoundException("Passage not found");
            }
            Passage passage = passageRepository.findById((int) theId)
                    .orElseThrow(() -> new ResourceNotFoundException("Passage not found"));
            return new PassageOnlyDto(passage.getId(), passage.getPassage());
        }
        if (language.equalsIgnoreCase("Japanese")) {
            var passage = japanesePassageRepository.findById(theId)
                    .orElseThrow(() -> new ResourceNotFoundException("Passage not found"));
            return new PassageOnlyDto(passage.getId(), passage.getPassage());
        }
        if (language.equalsIgnoreCase("Korean")) {
            var passage = koreanPassageRepository.findById(theId)
                    .orElseThrow(() -> new ResourceNotFoundException("Passage not found"));
            return new PassageOnlyDto(passage.getId(), passage.getPassage());
        }
        throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST, "Language must be Chinese, Japanese or Korean.");
    }

    @Override
    public List<String> getSegmentedPassageBy(int theId) {
        Passage passage = passageRepository.findById(theId).orElse(null);

        if(passage == null){
            // we didn't find the employee
            throw new RuntimeException("Passage not found");
        }

        List<String> words = new java.util.ArrayList<>();
        String[] paragraphs = passage.getPassage().split("\\r?\\n");
        for (String paragraph : paragraphs) {
            if (paragraph.isBlank()) {
                continue;
            }
            if (!words.isEmpty()) {
                words.add("\n");
            }
            HanLP.segment(paragraph.strip())
                    .stream()
                    .map(term -> term.word)
                    .filter(word -> !word.isBlank())
                    .forEach(words::add);
        }
        return words;
    }

    @Override
    public List<SegmentedWordDto> getSegmentedPassageWithPinyin(int theId) {
        return getSegmentedPassageWithPinyin(theId, null);
    }

    @Override
    public List<SegmentedWordDto> getSegmentedPassageWithPinyin(int theId, Long userId) {
        List<String> words = getSegmentedPassageBy(theId);
        var statusLevels = userId == null
                ? java.util.Map.<String, Integer>of()
                : vocabularyProgressService.getStatusLevels(userId, words, "Chinese");

        return words.stream()
                .map(word -> {
                    if (word.equals("\n")) {
                        return new SegmentedWordDto(word, null, null);
                    }
                    Integer statusLevel = statusLevels.get(word);
                    try {
                        return new SegmentedWordDto(
                                word,
                                dictionaryService.findByWord(word).formattedPinyin(),
                                statusLevel);
                    } catch (ResourceNotFoundException exception) {
                        return new SegmentedWordDto(word, getFallbackPinyin(word), statusLevel);
                    }
                })
                .toList();
    }

    private String getFallbackPinyin(String word) {
        List<String> pinyinSyllables = word.codePoints()
                .filter(codePoint -> Character.UnicodeScript.of(codePoint)
                        == Character.UnicodeScript.HAN)
                .mapToObj(codePoint -> new String(Character.toChars(codePoint)))
                .map(this::findCharacterPinyin)
                .filter(pinyin -> pinyin != null && !pinyin.isBlank())
                .toList();

        return pinyinSyllables.isEmpty() ? null : String.join(" ", pinyinSyllables);
    }

    private String findCharacterPinyin(String character) {
        try {
            return dictionaryService.findByWord(character).formattedPinyin();
        } catch (ResourceNotFoundException exception) {
            return HanLP.convertToPinyinString(character, " ", true);
        }
    }

    @Transactional
    public CreatedPassageDto create(PassageDto thePassage){
        String language = thePassage.getLanguage() == null
                ? "chinese" : thePassage.getLanguage().trim().toLowerCase(Locale.ROOT);
        if (language.equals("japanese") || language.equals("korean")) {
            return createInLanguageTable(thePassage, language);
        }
        if (!language.equals("chinese")) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Language must be Chinese, Japanese or Korean.");
        }

        Passage passage = new Passage(0, thePassage.getPassage(), thePassage.getTitle(), thePassage.getImageUrl());
        passage.setSourceUrl(thePassage.getSourceUrl());

        Passage saved = passageRepository.save(passage);

        if (thePassage.getUserId() != null) {
            userPassageRepository.save(new UserPassage(thePassage.getUserId(), saved.getId()));
        }

        return new CreatedPassageDto(saved.getId(), saved.getTitle(), saved.getPassage(),
                saved.getImageUrl(), "Chinese");
    }

    // Same tables and link as the Node URL importer (backend-nodejs/src/repositories).
    private CreatedPassageDto createInLanguageTable(PassageDto thePassage, String language) {
        Long id = jdbcTemplate.queryForObject(
                "INSERT INTO " + language + "_passage (title, passage, image_url, source_url)"
                        + " VALUES (?, ?, ?, ?) RETURNING id",
                Long.class,
                thePassage.getTitle(), thePassage.getPassage(),
                thePassage.getImageUrl() == null || thePassage.getImageUrl().isBlank()
                        ? null : thePassage.getImageUrl(),
                thePassage.getSourceUrl());
        if (thePassage.getUserId() != null) {
            jdbcTemplate.update(
                    "INSERT INTO user_" + language + "_passage (user_id, passage_id)"
                            + " VALUES (?, ?) ON CONFLICT DO NOTHING",
                    thePassage.getUserId(), id);
        }
        String displayLanguage = language.equals("japanese") ? "Japanese" : "Korean";
        return new CreatedPassageDto(id, thePassage.getTitle(), thePassage.getPassage(),
                thePassage.getImageUrl(), displayLanguage);
    }

    public Passage update(PassageDto thePassage){

        int passageId = thePassage.getId();
        Passage passage = passageRepository.findById(passageId)
                .orElse(null);
        if(passage == null){
            // we didn't find the employee
            throw new RuntimeException("Passage not found");
        }

        passage.setPassage(thePassage.getPassage());

        return passageRepository.save(passage);
    }

    public void deleteById(int theId) {

        Passage passage = passageRepository.findById(theId).orElse(null);

        if(passage == null){
            // we didn't find the employee
            throw new RuntimeException("Passage not found");
        }

        passageRepository.deleteById(theId);
    }



}
