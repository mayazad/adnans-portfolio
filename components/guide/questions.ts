// Starter questions shared by the home "Ask Zad" card and the chat panel, so
// the panel can leave out the ones the card is already showing.

/** The three questions on the home page card. */
export const CARD_QUESTIONS = [
  { q: 'Which project should I look at first?', label: 'Which project should I look at first?' },
  { q: 'What kind of role is he looking for?', label: 'What kind of role is he looking for?' },
  { q: 'What does Mayaz build?', label: 'What does he build?' },
]

/** Extra questions that top up the panel's suggestions when some are filtered out. */
export const MORE_QUESTIONS = {
  site: ['Which projects can I try live?', 'What was his thesis about?', 'Has he won any competitions?', 'Can I download his CV?'],
  case: ['What does this project do?', 'Can I try it?', 'What stack does it use?', 'What were the key decisions?'],
}
