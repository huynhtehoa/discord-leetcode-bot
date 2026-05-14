export const QUERY_ACTIVE_DAILY = `
query ActiveDaily {
  activeDailyCodingChallengeQuestion {
    date
    link
    question {
      title
      titleSlug
      difficulty
      content
      topicTags { name slug }
      similarQuestions
      solution { content }
    }
  }
}
`;

export const QUERY_QUESTION = `
query QuestionBySlug($titleSlug: String!) {
  question(titleSlug: $titleSlug) {
    title
    titleSlug
    difficulty
    content
    topicTags { name slug }
    similarQuestions
    solution { content }
  }
}
`;

export const QUERY_QUESTION_LIST_TOTAL = `
query QuestionListTotal($skip: Int!, $limit: Int!, $filters: QuestionListFilterInput) {
  questionList(categorySlug: "" skip: $skip limit: $limit filters: $filters) {
    totalNum
  }
}
`;

export const QUERY_QUESTION_LIST_PAGE = `
query QuestionListPage($skip: Int!, $limit: Int!, $filters: QuestionListFilterInput) {
  questionList(categorySlug: "" skip: $skip limit: $limit filters: $filters) {
    totalNum
    data {
      titleSlug
      difficulty
      topicTags { slug }
    }
  }
}
`;
