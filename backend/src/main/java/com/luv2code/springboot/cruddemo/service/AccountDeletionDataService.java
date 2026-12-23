package com.luv2code.springboot.cruddemo.service;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class AccountDeletionDataService {
    private final JdbcTemplate jdbcTemplate;

    public AccountDeletionDataService(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @Transactional
    public void deletePostgresAccountData(String firebaseUid) {
        List<Integer> userIds = jdbcTemplate.query(
                "SELECT id FROM public.\"user\" WHERE firebase_uid = ?",
                (resultSet, rowNumber) -> resultSet.getInt("id"),
                firebaseUid
        );

        if (!userIds.isEmpty()) {
            int userId = userIds.get(0);
            deleteByUserId("user_passage", userId);
            deleteByUserId("user_chinese_passage", userId);
            deleteByUserId("user_japanese_passage", userId);
            deleteByUserId("user_korean_passage", userId);
            deleteByUserId("user_passage_completion", userId);
            deleteByUserId("user_passage_progress", userId);
            deleteByUserId("user_word_progress", userId);
            deleteByUserId("user_word_progress_chinese", userId);
            deleteByUserId("user_word_progress_japanese", userId);
            deleteByUserId("user_word_progress_korean", userId);
            deleteByUserId("setting", userId);
            deleteByUserId("story_like", userId);
            deleteByUserId("story_like_chinese", userId);
            deleteByUserId("story_like_japanese", userId);
            deleteByUserId("story_like_korean", userId);
            deleteByUserId("recent_history", userId);
            deleteByUserId("user_listening_day", userId);
        }

        jdbcTemplate.update(
                "DELETE FROM public.user_login_streak WHERE firebase_uid = ?",
                firebaseUid
        );
        jdbcTemplate.update(
                "DELETE FROM public.\"user\" WHERE firebase_uid = ?",
                firebaseUid
        );
    }

    private void deleteByUserId(String tableName, int userId) {
        if ("user_passage".equals(tableName) && !nodePassageLinksTableExists()) {
            return;
        }
        jdbcTemplate.update(
                "DELETE FROM public." + tableName + " WHERE user_id = ?",
                userId
        );
    }

    private boolean nodePassageLinksTableExists() {
        Boolean exists = jdbcTemplate.queryForObject(
                "SELECT to_regclass('public.user_passage') IS NOT NULL",
                Boolean.class
        );
        return Boolean.TRUE.equals(exists);
    }
}
