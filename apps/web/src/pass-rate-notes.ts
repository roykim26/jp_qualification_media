/**
 * The three points every pass-rate surface must state, in one place.
 *
 * `/pass-rate/history/` and the R5 methodology page render these same strings,
 * so "how to read this table" cannot end up with two different explanations.
 */
export const PASS_RATE_READING_NOTES = [
  '分母の定義は資格・実施回によって異なります。申込者数を分母にする統計と、受験者数を分母にする統計が混在するため、同じ「合格率」でも意味が異なります。',
  '同じ年度に複数回の試験が実施される場合は、回ごとに数値が分かれます。年間の数値と回ごとの数値を混同しないでください。',
  '合格率の年度ごとの変動は、試験内容や受験者層の変化など複数の要因で動きます。数値の変動だけを難易度の変化とみなすことはできません。',
] as const;

export const PASS_RATE_CITATION_NOTE =
  '引用するときは、出典URL（本サイトの該当ページ）、対象年度、確認日を明記してください。';
