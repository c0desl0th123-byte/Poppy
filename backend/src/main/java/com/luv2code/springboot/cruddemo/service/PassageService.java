package com.luv2code.springboot.cruddemo.service;

import com.luv2code.springboot.cruddemo.dto.CreatedPassageDto;
import com.luv2code.springboot.cruddemo.dto.PassageDto;
import com.luv2code.springboot.cruddemo.dto.PassageOnlyDto;
import com.luv2code.springboot.cruddemo.dto.PassageTitleOnlyDto;
import com.luv2code.springboot.cruddemo.dto.SegmentedWordDto;
import com.luv2code.springboot.cruddemo.entity.Passage;

import java.util.List;

public interface PassageService {
//    List<Passage> findAll();


    PassageOnlyDto findById(long theId, String language);
    List<String> getSegmentedPassageBy(int theId);
    List<SegmentedWordDto> getSegmentedPassageWithPinyin(int theId);
    List<SegmentedWordDto> getSegmentedPassageWithPinyin(int theId, Long userId);

    CreatedPassageDto create(PassageDto thePassage);

    Passage update(PassageDto thePassage);

    void deleteById(int theId);
}