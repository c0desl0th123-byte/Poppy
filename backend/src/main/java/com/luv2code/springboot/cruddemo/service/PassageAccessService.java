package com.luv2code.springboot.cruddemo.service;

import com.luv2code.springboot.cruddemo.dto.PassageTitleOnlyDto;
import com.luv2code.springboot.cruddemo.exception.ResourceNotFoundException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Locale;

/**
 * Passages are either curated (the shared library every user sees) or imported
 * by a user, in which case only users linked to them may read them.
 */
@Service
public class PassageAccessService {
    private static final int NO_USER = -1;

    // Chinese imports are linked in user_passage (Node importer and Java import)
    // and, for older data, user_chinese_passage.
    private static final String CHINESE_VISIBLE = """
            (p.curated
             OR EXISTS (SELECT 1 FROM user_passage u WHERE u.passage_id = p.id AND u.user_id = ?)
             OR EXISTS (SELECT 1 FROM user_chinese_passage u WHERE u.passage_id = p.id AND u.user_id = ?))
            """;

    private final JdbcTemplate jdbcTemplate;

    public PassageAccessService(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public List<PassageTitleOnlyDto> listVisibleChinese(Integer dbUserId) {
        return listVisible("Chinese", dbUserId);
    }

    /** The shared library plus the user's own imports, in one language. */
    public List<PassageTitleOnlyDto> listVisible(String language, Integer dbUserId) {
        int userId = dbUserId == null ? NO_USER : dbUserId;
        RowMapper<PassageTitleOnlyDto> mapper = (rs, rowNum) -> new PassageTitleOnlyDto(
                rs.getInt("id"), rs.getString("title"), rs.getString("image_url"));
        return switch (normalize(language)) {
            case "chinese" -> jdbcTemplate.query(
                    "SELECT p.id, p.title, p.image_url FROM chinese_passage p WHERE "
                            + CHINESE_VISIBLE + " ORDER BY p.id",
                    mapper, userId, userId);
            case "japanese", "korean" -> {
                String lang = normalize(language);
                yield jdbcTemplate.query(
                        "SELECT p.id, p.title, p.image_url FROM " + lang + "_passage p WHERE (p.curated"
                                + " OR EXISTS (SELECT 1 FROM user_" + lang + "_passage u"
                                + " WHERE u.passage_id = p.id AND u.user_id = ?)) ORDER BY p.id",
                        mapper, userId);
            }
            default -> throw unsupportedLanguage();
        };
    }

    private static String normalize(String language) {
        return language == null ? "chinese" : language.trim().toLowerCase(Locale.ROOT);
    }

    private static ResponseStatusException unsupportedLanguage() {
        return new ResponseStatusException(
                HttpStatus.BAD_REQUEST, "Language must be Chinese, Japanese or Korean.");
    }

    /** Throws 404 unless the passage is curated or the user imported it. */
    public void requireReadable(long passageId, String language, Integer dbUserId) {
        int userId = dbUserId == null ? NO_USER : dbUserId;
        Boolean readable = switch (normalize(language)) {
            case "chinese" -> jdbcTemplate.queryForObject(
                    "SELECT EXISTS (SELECT 1 FROM chinese_passage p WHERE p.id = ? AND "
                            + CHINESE_VISIBLE + ")",
                    Boolean.class, passageId, userId, userId);
            case "japanese" -> jdbcTemplate.queryForObject(
                    "SELECT EXISTS (SELECT 1 FROM japanese_passage p WHERE p.id = ? AND (p.curated"
                            + " OR EXISTS (SELECT 1 FROM user_japanese_passage u"
                            + " WHERE u.passage_id = p.id AND u.user_id = ?)))",
                    Boolean.class, passageId, userId);
            case "korean" -> jdbcTemplate.queryForObject(
                    "SELECT EXISTS (SELECT 1 FROM korean_passage p WHERE p.id = ? AND (p.curated"
                            + " OR EXISTS (SELECT 1 FROM user_korean_passage u"
                            + " WHERE u.passage_id = p.id AND u.user_id = ?)))",
                    Boolean.class, passageId, userId);
            default -> throw unsupportedLanguage();
        };
        if (!Boolean.TRUE.equals(readable)) {
            throw new ResourceNotFoundException("Passage not found");
        }
    }
}
